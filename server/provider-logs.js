import { openSync, readSync, closeSync, createReadStream, constants } from 'node:fs'
import { createInterface } from 'node:readline'
import { basename, isAbsolute, resolve } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import * as zlib from 'node:zlib'

const uuid = /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const parse = (s) => {
  try {
    return JSON.parse(s)
  } catch {
    return null
  } // a writer may still be appending
}
const visible = (content) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content
          .filter(
            (t) => ['text', 'input_text', 'output_text'].includes(t?.type) && typeof t.text === 'string',
          )
          .map((t) => t.text)
          .join('\n')
      : ''

// Keep a bounded projection. In particular never surface reasoning, tool output,
// environment records, or provider request bodies from the local transcript.
class Transcript {
  constructor(source, path) {
    this.source = source
    this.path = path
    this.messages = []
    this.steps = []
    this.checkpoints = []
    this.nativeId = basename(path, path.endsWith('.jsonl.zst') ? '.jsonl.zst' : '.jsonl').match(
      uuid,
    )?.[0]
    this.child = path.match(/[/\\]subagents[/\\]agent-([\w-]+)\.jsonl$/)?.[1]
    this.status = 'Idle'
  }
  message(role, text, time) {
    if (!['user', 'assistant'].includes(role) || typeof text !== 'string') return
    text = text.trim()
    if (
      !text ||
      /^<(environment_context|permissions instructions|local-command-|command-|system-reminder|ide_|turn_aborted|subagent_notification|tool_result)/i.test(
        text,
      )
    )
      return
    if (role === 'user') {
      this.title ||= text.slice(0, 120)
      this.task = text.slice(0, 300)
    }
    const previous = this.messages[0]
    // Codex writes both response_item and event_msg for the same message.
    text = text.slice(0, 32000)
    if (
      this.source === 'codex' &&
      previous?.role === role &&
      previous.text === text &&
      previous.run === this.run
    )
      return
    this.messages.unshift({ role, text, time, run: this.run })
    if (this.messages.length > 80) this.messages.pop()
  }
  checkpoint(status, time, files) {
    if (!files.length) return
    this.checkpoints.unshift({ status, time, files: files.slice(0, 100) })
    if (this.checkpoints.length > 30) this.checkpoints.pop()
  }
  plan(items) {
    if (!Array.isArray(items)) return
    this.steps = items
      .filter((t) => typeof (t?.step ?? t?.content) === 'string')
      .slice(0, 100)
      .map((t) => ({ text: t.step ?? t.content, status: t.status }))
    this.planRun = this.run
  }
  codex({ type, payload: p, timestamp: time }) {
    if (!p) return
    if (type === 'session_meta') {
      if (this.cwd) return
      if (typeof p.id !== 'string' || !uuid.test(p.id) || p.id.length !== 36 || p.id !== this.nativeId)
        return
      this.cwd = p.cwd
      this.created = p.timestamp || time
      const spawned = p.source?.subagent?.thread_spawn
      this.parent = p.parent_thread_id || spawned?.parent_thread_id
      this.child = !!(this.parent || p.source?.subagent || p.thread_source === 'subagent')
      // Some rollouts prefix a child's own events with an entire parent transcript.
      if (this.child) this.inherited = p.subagent_history_start_ordinal
      this.hidden = /t3[ -]?code/i.test(p.originator) || p.thread_source === 'guardian_review'
      this.name = p.agent_nickname || spawned?.agent_nickname
      this.model = p.model
    } else if (type === 'turn_context' || type === 'token_usage_record') {
      this.model = p.model || this.model
      this.run = p.turn_id || this.run
      if (p.sandbox_policy?.type) this.sandbox = p.sandbox_policy.type
    } else if (type === 'event_msg') {
      if (p.turn_id) this.run = p.turn_id
      switch (p.type) {
        case 'task_started':
        case 'turn_started':
          this.status = 'Working'
          this.run = p.turn_id || time
          break
        case 'user_message':
          this.message('user', p.message, time)
          this.status = 'Working'
          break
        case 'agent_message':
          this.message('assistant', p.message, time)
          break
        case 'token_count':
          this.usage = p.info?.last_token_usage?.total_tokens ?? this.usage
          break
        case 'task_complete':
        case 'turn_complete':
          this.message('assistant', p.last_agent_message, time)
          this.status = 'Idle'
          break
        case 'turn_aborted':
        case 'error':
          this.status = 'Failed'
          break
        case 'patch_apply_end':
          this.checkpoint(
            p.success === false ? 'Patch failed' : 'Patch applied',
            time,
            Object.keys(p.changes || {}),
          )
          break
      }
    } else if (type === 'response_item') {
      if (p.type === 'message') this.message(p.role, visible(p.content), time)
      if (p.type === 'function_call' && p.name === 'update_plan') this.plan(parse(p.arguments)?.plan)
    }
  }
  claude(r) {
    if (r.type === 'custom-title') this.name = r.customTitle
    if (r.type === 'agent-name') this.name ||= r.agentName
    if (r.type === 'system' && r.subtype === 'turn_duration') this.status = 'Idle'
    if (!['user', 'assistant'].includes(r.type) || !r.message || r.isMeta) return
    if (this.child) {
      this.nativeId ||= r.sessionId
      this.parent = this.nativeId
    }
    if (r.sessionId !== this.nativeId) return
    if (/t3[ -]?code/i.test(r.entrypoint)) this.hidden = true
    this.cwd ||= r.cwd
    this.created ||= r.timestamp
    const text = visible(r.message.content)
    if (r.type === 'user') {
      if (text) this.run = r.promptId || r.uuid || r.timestamp
      this.status = 'Working'
    } else {
      this.model = r.message.model || this.model
      const usage = r.message.usage
      if (Number.isFinite(usage?.input_tokens))
        this.usage =
          usage.input_tokens +
          (usage.cache_creation_input_tokens || 0) +
          (usage.cache_read_input_tokens || 0) +
          (usage.output_tokens || 0)
      this.run ||= r.promptId || r.uuid || r.timestamp
      this.status = r.isApiErrorMessage
        ? 'Failed'
        : r.message.stop_reason === 'tool_use'
          ? 'Working'
          : 'Idle'
      if (Array.isArray(r.message.content))
        for (const item of r.message.content) {
          if (item?.type !== 'tool_use') continue
          this.status = 'Working'
          if (item.name === 'TodoWrite') this.plan(item.input?.todos)
          if (
            ['Write', 'Edit', 'MultiEdit'].includes(item.name) &&
            typeof item.input?.file_path === 'string'
          )
            this.checkpoint(item.name + ' requested', r.timestamp, [item.input.file_path])
        }
    }
    this.message(r.type, text, r.timestamp)
  }
  ingest(line) {
    if (this.inherited > 0) {
      this.inherited--
      return
    }
    const row = parse(line)
    if (row && typeof row === 'object') this[this.source](row)
  }
  summary(stat) {
    if (
      !this.nativeId ||
      !this.cwd ||
      typeof this.cwd !== 'string' ||
      !isAbsolute(this.cwd) ||
      !uuid.test(this.nativeId) ||
      this.nativeId.length !== 36
    )
      return
    const source = this.source
    const id = source + ':' + this.nativeId + (source === 'claude' && this.child ? ':' + this.child : '')
    const last = this.messages[0]
    const report = last?.role === 'assistant' && last.run === this.run ? last.text : ''
    const signal =
      this.status !== 'Idle' || !report
        ? null
        : /^\s*\[QUESTION\]/im.test(report)
          ? 'question'
          : /^\s*\[CHECKPOINT\]/im.test(report)
            ? 'checkpoint'
            : null
    const name = String(
      this.name ||
        this.title ||
        (source === 'codex' ? 'Codex' : 'Claude') + ' · ' + this.nativeId.slice(-6),
    )
      .replace(/\s+/g, ' ')
      .slice(0, 90)
    return {
      nativeId: this.nativeId,
      cwd: resolve(this.cwd),
      path: this.path,
      child: this.child,
      hidden: this.hidden,
      sandbox: this.sandbox,
      parent: this.parent,
      agent: {
        id,
        nativeId: source === 'claude' && this.child ? this.child : this.nativeId,
        name,
        source,
        provider: source === 'codex' ? 'OpenAI' : 'Claude',
        parentId: this.parent ? source + ':' + this.parent : null,
        origin: this.child ? 'provider_native' : null,
        model: this.model || '',
        created: this.created || stat.birthtime.toISOString(),
        task: this.task,
        plan: this.planRun === this.run ? this.steps : [],
        usage: this.usage,
        result: this.status === 'Idle' ? report.slice(0, 800) : '',
        reportProgress: this.status === 'Working' ? report.slice(0, 600) : '',
        summary: report.slice(0, 240),
        settled: this.child && this.status === 'Idle' && !signal ? stat.mtime.toISOString() : null,
        updated: stat.mtime.toISOString(),
        run: this.run || last?.time || stat.mtime.toISOString(),
        runStatus:
          this.status === 'Idle' ? 'completed' : this.status === 'Working' ? 'running' : 'failed',
        signal,
        status: signal === 'question' ? 'Question' : signal ? 'Review' : this.status,
        marketing: /\b(marketing|tiktok|instagram|reels?|slideshow|social media)\b/i.test(name),
      },
    }
  }
}

// Rollouts can be hundreds of MB. Sample only the header and the latest events
// on discovery. Read the full stream only when someone opens a desk.
export function summary(source, path, stat) {
  const view = new Transcript(source, path)
  const fd = openSync(path, 'r')
  const windowSize = 512 * 1024
  function read(start, length) {
    const buf = Buffer.alloc(length)
    const n = readSync(fd, buf, 0, length, start)
    const lines = buf.toString('utf8', 0, n).split('\n')
    if (start) lines.shift()
    if (start + n < stat.size) lines.pop()
    for (const line of lines) view.ingest(line)
  }
  try {
    if (stat.size <= 2 * windowSize) read(0, stat.size)
    else {
      read(0, windowSize)
      view.inherited = 0
      read(stat.size - windowSize, windowSize)
    }
    return view.summary(stat)
  } finally {
    closeSync(fd)
  }
}

async function decoder() {
  if (zlib.createZstdDecompress) return zlib.createZstdDecompress()
  // Node 22.14 predates the built-in decoder. The packaged Mac runtime uses native Zstd.
  const { Decompress } = await import('fzstd')
  const stream = new Transform({
    transform(chunk, _, done) {
      try {
        unpack.push(chunk)
        done()
      } catch (error) {
        done(error)
      }
    },
    flush(done) {
      try {
        unpack.push(new Uint8Array(), true)
        done()
      } catch (error) {
        done(error)
      }
    },
  })
  const unpack = new Decompress((chunk) => stream.push(chunk))
  return stream
}

async function compressedView(path, signal) {
  const view = new Transcript('codex', path)
  const unpack = await decoder()
  const file = createReadStream(path, { flags: constants.O_RDONLY | constants.O_NOFOLLOW })
  await pipeline(
    file,
    unpack,
    async (chunks) => {
      // Keep at most one bounded record. Media and tool results can span megabytes.
      let line = ''
      for await (const chunk of chunks.setEncoding('utf8')) {
        let start = 0
        while (start < chunk.length) {
          const end = chunk.indexOf('\n', start)
          if (line !== null) {
            const part = chunk.slice(start, end === -1 ? undefined : end)
            line = line.length + part.length <= 1024 * 1024 ? line + part : null
          }
          if (end === -1) break
          view.ingest(line || '')
          line = ''
          start = end + 1
        }
      }
      if (line) view.ingest(line)
    },
    { signal },
  )
  return view
}

export async function compressedSummary(path, stat, signal) {
  return (await compressedView(path, signal)).summary(stat)
}

export async function transcript(source, path) {
  if (source === 'codex' && path.endsWith('.jsonl.zst')) {
    const { messages, steps, planRun, checkpoints } = await compressedView(path)
    return { messages, steps, planRun, checkpoints, questions: [] }
  }
  const view = new Transcript(source, path)
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity })
  for await (const line of lines) view.ingest(line)
  const { messages, steps, planRun, checkpoints } = view
  return { messages, steps, planRun, checkpoints, questions: [] }
}
