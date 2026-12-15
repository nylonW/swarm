import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { accessSync, constants, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, delimiter, isAbsolute, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { compressedSummary, summary, transcript } from './provider-logs.js'

const sources = ['codex', 'claude']
const sessions = new Map()
const cache = new Map()
const archives = new Map()
let indexing = false
const active = new Set()
const failed = new Map()
const claudeHome = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')

// Claude keeps process-scoped session records, sometimes after an unclean
// exit. A stale record alone must not lock a desk forever.
function claudeOwners() {
  const dir = join(claudeHome(), 'sessions')
  const owned = new Map()
  let records
  try {
    records = readdirSync(dir, { withFileTypes: true })
  } catch {
    return owned
  }
  for (const entry of records) {
    if (!entry.isFile() || !/^\d+\.json$/.test(entry.name)) continue
    try {
      const { pid, sessionId, status } = JSON.parse(readFileSync(join(dir, entry.name), 'utf8'))
      if (!Number.isSafeInteger(pid) || pid <= 0 || !sessionId) continue
      process.kill(pid, 0) // existence check only, no signal sent
      owned.set(sessionId, status || 'open')
    } catch {
      /* exited or still writing */
    }
  }
  return owned
}

function binary(source) {
  const preferred = process.env['SWARM_' + source.toUpperCase() + '_BIN']
  const choices = preferred
    ? [preferred]
    : (process.env.PATH || '')
        .split(delimiter)
        .filter(isAbsolute)
        .map((dir) => join(dir, source))
  return choices.find((path) => {
    try {
      if (!isAbsolute(path)) return false
      accessSync(path, constants.X_OK)
      return statSync(path).isFile()
    } catch {
      return false
    }
  })
}
export function detection() {
  return { codex: !!binary('codex'), claude: !!binary('claude') }
}

function* logs(dir, depth, codex) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (depth && entry.isDirectory()) yield* logs(path, depth - 1, codex)
    else if (
      entry.isFile() &&
      (entry.name.endsWith('.jsonl') || (codex && entry.name.endsWith('.jsonl.zst')))
    )
      yield path
  }
}
function stamp(stat) {
  return [stat.ino, stat.size, stat.mtimeMs].join(':')
}
function accessibleFolder(cwd) {
  try {
    return statSync(cwd).isDirectory()
  } catch {
    return false
  }
}
// Index the newest archives first, one stream at a time, outside the synchronous
// dashboard refresh. Each result belongs only to its original file stamp.
async function indexArchives() {
  if (indexing) return
  indexing = true
  try {
    while (archives.size) {
      const [path, item] = archives.entries().next().value
      archives.delete(path)
      item.controller = new AbortController()
      try {
        item.entry = await compressedSummary(path, item.stat, item.controller.signal)
        if (!item.entry) item.unreadable = true
      } catch {
        item.unreadable = true
      } finally {
        item.pending = false
        delete item.controller
      }
    }
  } finally {
    indexing = false
  }
}

function scan(source, issues, seen, skip) {
  const root =
    source === 'codex'
      ? join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions')
      : join(claudeHome(), 'projects')
  const entries = []
  let unreadable = 0
  try {
    const paths = new Set(logs(root, 3, source === 'codex'))
    let pending = 0
    const added = []
    for (const path of paths) {
      try {
        const compressed = path.endsWith('.jsonl.zst')
        // Codex can temporarily keep both versions while resuming a session.
        if (compressed && paths.has(path.slice(0, -4))) continue
        const stat = lstatSync(path)
        if (!stat.isFile()) continue
        seen.add(path)
        const key = stamp(stat)
        if (cache.get(path)?.key !== key) {
          cache.get(path)?.controller?.abort()
          if (compressed) {
            const item = { key, stat, pending: true }
            cache.set(path, item)
            added.push([path, item])
          } else cache.set(path, { key, entry: summary(source, path, stat) })
        }
        const { entry, pending: waiting, unreadable: error } = cache.get(path)
        if (waiting || error) {
          // Don't expose a T3 descendant while its parent's origin is unknown.
          skip.add(basename(path, '.jsonl.zst').slice(-36))
          if (waiting) pending++
          else unreadable++
        }
        if (entry) entries.push({ ...entry, key })
      } catch {
        unreadable++
      }
    }
    if (pending) issues.push('Indexing ' + pending + ' compressed Codex sessions.')
    for (const [path, item] of added.sort((a, b) => b[1].stat.mtimeMs - a[1].stat.mtimeMs))
      archives.set(path, item)
  } catch (e) {
    if (e.code !== 'ENOENT') issues.push('Cannot open ' + source + ' session directory.')
  }
  if (unreadable) issues.push('Could not read ' + unreadable + ' local ' + source + ' logs.')
  return entries
}

export function standalone({ projects = [], exclude = new Set(), enabled = [] } = {}) {
  const result = projects.map((p) => ({ ...p, agents: [...p.agents], past: [...(p.past || [])] }))
  const folders = new Map(result.filter((p) => p.path).map((p) => [resolve(p.path), p]))
  const seen = new Set(),
    issues = []
  sessions.clear()
  for (const source of sources) {
    if (!enabled.includes(source)) continue
    const skip = new Set(exclude)
    const entries = scan(source, issues, seen, skip)
    const bin = binary(source)
    const owners = source === 'claude' ? claudeOwners() : new Map()
    if (!bin) issues.push(source + ' CLI unavailable. Session history is read-only.')
    for (const entry of entries) if (entry.hidden) skip.add(entry.nativeId)
    // Exclude the whole subtree even if only its root was registered by T3.
    let count
    do {
      count = skip.size
      for (const entry of entries) if (skip.has(entry.parent)) skip.add(entry.nativeId)
    } while (skip.size !== count)
    for (const entry of entries.sort((a, b) => b.agent.updated.localeCompare(a.agent.updated))) {
      const { nativeId, agent, cwd, key } = entry
      if (skip.has(nativeId) || skip.has(agent.nativeId) || sessions.has(agent.id)) continue
      let p = folders.get(cwd)
      if (!p) {
        const id = 'workspace:' + createHash('sha256').update(cwd).digest('hex').slice(0, 20)
        p = { id, path: cwd, name: basename(cwd) || cwd, agents: [], past: [], source: 'standalone' }
        folders.set(cwd, p)
        result.push(p)
      }
      const current = { ...agent, project: p.id }
      if (active.has(agent.id) || owners.get(agent.nativeId) === 'busy') {
        current.status = 'Working'
        current.runStatus = 'running'
        current.signal = null
      } else if (failed.get(agent.id) === key) {
        current.status = 'Failed'
        current.runStatus = 'failed'
        current.signal = null
        issues.push(source + ' could not finish a turn. Check the original session.')
      } else failed.delete(agent.id)
      if (entry.child) current.readonlyReason = 'Steer this worker through its parent session.'
      else if (entry.path.endsWith('.jsonl.zst'))
        current.readonlyReason = 'Reopen this compressed session in Codex to resume it.'
      else if (current.status === 'Working')
        current.readonlyReason =
          'A turn is in progress. Steer it in the original app or wait for completion.'
      else if (owners.has(agent.nativeId))
        current.readonlyReason = 'This session is open in Claude Code. Close it before resuming here.'
      else if (!bin) current.readonlyReason = source + ' CLI unavailable.'
      else if (!accessibleFolder(cwd)) current.readonlyReason = 'The session folder is unavailable.'
      sessions.set(agent.id, { ...entry, agent: { ...current }, bin })
      if (current.settled) p.past.push(current)
      else p.agents.push(current)
    }
  }
  for (const [path, item] of cache)
    if (!seen.has(path)) {
      item.controller?.abort()
      archives.delete(path)
      cache.delete(path)
    }
  if (archives.size) void indexArchives()
  return { projects: result, issues }
}
function lookup(agent) {
  const session = sessions.get(agent.id)
  if (!session || session.agent.project !== agent.project) throw Error('Session no longer available.')
  return session
}
export async function history(agent) {
  const {
    path,
    agent: { source },
  } = lookup(agent)
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) throw Error('Session no longer available.')
  return transcript(source, path)
}

export async function send(agent, message) {
  const { agent: current, path, nativeId, cwd, bin, key, sandbox } = lookup(agent)
  const { id, source } = current
  if (current.readonlyReason) throw Error(current.readonlyReason)
  if (active.has(id)) throw Error('A turn is already running.')
  if (source === 'claude' && claudeOwners().has(nativeId))
    throw Error('This session is already open in Claude Code.')
  if (current.run !== agent.run || stamp(lstatSync(path)) !== key)
    throw Error('Session changed. Refresh and retry.')
  if (typeof message !== 'string' || !message.trim()) throw Error('Enter feedback first.')
  // Keep a read-only turn read-only and cap broader Codex policies at workspace writes.
  const codexSandbox = sandbox === 'read-only' ? 'read-only' : 'workspace-write'
  const args =
    source === 'codex'
      ? ['exec', '--sandbox', codexSandbox, 'resume', '--json', nativeId, '-']
      : [
          '--print',
          '--resume',
          nativeId,
          '--permission-mode',
          'dontAsk',
          '--output-format',
          'stream-json',
          '--verbose',
        ]
  const cli = spawn(bin, args, { cwd, stdio: ['pipe', 'pipe', 'ignore'] })
  active.add(id)
  // Release the action queue as soon as the CLI confirms a session. Keep
  // draining stdout without storing output. The transcript owns the history.
  return new Promise((accept, reject) => {
    const timeout = setTimeout(
      () => reject(Error('No CLI confirmation yet. Check the original session before retrying.')),
      30000,
    )
    const failure = () =>
      reject(Error('Could not resume ' + source + '. Check the session and CLI sign-in.'))
    cli.on('error', failure)
    cli.stdin.on('error', failure)
    const lines = createInterface({ input: cli.stdout, crlfDelay: Infinity })
    lines.on('line', (line) => {
      let event
      try {
        event = JSON.parse(line)
        if (!event) return
      } catch {
        return
      }
      if (
        source === 'codex'
          ? event.type === 'thread.started' && event.thread_id === nativeId
          : event.type === 'system' && event.subtype === 'init' && event.session_id === nativeId
      ) {
        clearTimeout(timeout)
        accept()
      }
    })
    cli.once('close', (code) => {
      clearTimeout(timeout)
      active.delete(id)
      if (code === 0) accept()
      else {
        try {
          failed.set(id, stamp(lstatSync(path)))
        } catch {
          /* Session removed while CLI was running. */
        }
        failure()
      }
    })
    cli.stdin.end(message)
  })
}
