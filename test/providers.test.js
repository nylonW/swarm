import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { standalone, history, detection, send } from '../server/providers.js'

const enabled = ['codex', 'claude']
const row = (type, payload) => ({ type, payload, timestamp: new Date().toISOString() })
const event = (type, data) => row('event_msg', { type, ...data })
const lines = (...records) => records.map((r) => JSON.stringify(r) + '\n').join('')

function setup(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'swarm-provider-')))
  const cwd = join(root, 'folder with spaces')
  mkdirSync(cwd)
  const vars = {
    CODEX_HOME: join(root, 'codex'),
    CLAUDE_CONFIG_DIR: join(root, 'claude'),
    SWARM_CODEX_BIN: join(root, 'codex-mock'),
    SWARM_CLAUDE_BIN: join(root, 'claude-mock'),
  }
  for (const [k, v] of Object.entries(vars)) {
    const old = process.env[k]
    process.env[k] = v
    t.after(() => {
      if (old === undefined) delete process.env[k]
      else process.env[k] = old
    })
  }
  t.after(() => {
    standalone()
    rmSync(root, { recursive: true, force: true })
  })
  function write(path, ...records) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, lines(...records))
    return path
  }
  function codex(id, meta = {}, ...events) {
    return write(
      join(vars.CODEX_HOME, 'sessions/2026/12/14', 'rollout-2026-12-14T20-40-00-' + id + '.jsonl'),
      row('session_meta', { id, cwd, ...meta }),
      ...events,
    )
  }
  function claude(id, child, ...records) {
    return write(
      join(
        vars.CLAUDE_CONFIG_DIR,
        'projects',
        '-example',
        child ? id + '/subagents/agent-' + child + '.jsonl' : id + '.jsonl',
      ),
      ...records.map((r) => ({ sessionId: id, cwd, timestamp: new Date().toISOString(), ...r })),
    )
  }
  function mock(source, body) {
    writeFileSync(
      vars['SWARM_' + source.toUpperCase() + '_BIN'],
      '#!' + process.execPath + '\n' + body,
      { mode: 0o700 },
    )
  }
  return { cwd, codex, claude, mock }
}

test('sources are opt-in, merged by exact path, and exclude T3 roots and descendants', async (t) => {
  const { cwd, codex, claude } = setup(t)
  const id = randomUUID(),
    t3 = randomUUID(),
    nested = randomUUID()
  codex(id, {}, event('task_started', { turn_id: 't1' }))
  codex(t3)
  codex(nested, { parent_thread_id: t3 })
  codex(randomUUID(), { source: { subagent: { thread_spawn: { parent_thread_id: nested } } } })
  codex(randomUUID(), { originator: 'T3 Code' })
  claude(randomUUID(), null, { type: 'user', entrypoint: 't3-code', message: { content: 'Skip' } })
  claude(randomUUID(), null, { type: 'user', message: { content: 'Also working' } })
  const projects = [{ id: 'p', path: cwd, name: 'Folder', agents: [{ id: 'existing' }], past: [] }]
  assert.deepEqual(standalone({ projects }), { projects, issues: [] })
  const imported = standalone({ projects, enabled, exclude: new Set([t3]) })
  assert.equal(imported.projects.length, 1)
  assert.equal(projects[0].agents.length, 1)
  const [, a, b] = imported.projects[0].agents
  assert.equal(imported.projects[0].agents.length, 3)
  assert.equal(a.id, 'codex:' + id)
  assert.equal(a.project, 'p')
  assert.equal(b.source, 'claude')
  assert.equal(b.status, 'Working')
  assert.deepEqual(detection(), { codex: false, claude: false })
  assert.equal(imported.issues.length, 2)
  const standaloneOnly = standalone({ enabled, exclude: new Set([t3]) })
  assert.equal(standaloneOnly.projects.length, 1)
  assert.equal(standaloneOnly.projects[0].id, standalone({ enabled: ['claude'] }).projects[0].id)
  await assert.rejects(history(a), /no longer available/)
})

test('Codex projects visible messages, plan and file changes and refreshes on append', async (t) => {
  const { codex } = setup(t)
  const id = randomUUID()
  const file = codex(
    id,
    {},
    event('task_started', { turn_id: 'turn-1' }),
    row('turn_context', { model: 'gpt-test' }),
    row('response_item', { type: 'message', role: 'developer', content: 'private' }),
    event('user_message', { message: 'Fix toolbar' }),
    row('response_item', {
      type: 'function_call',
      name: 'update_plan',
      arguments: JSON.stringify({ plan: [{ step: 'Inspect', status: 'completed' }] }),
    }),
    row('response_item', { type: 'reasoning', summary: 'private' }),
    row('response_item', { type: 'function_call_output', output: 'private'.repeat(160000) }),
    event('patch_apply_end', { success: true, changes: { 'toolbar.js': {} } }),
  )
  const get = () => standalone({ enabled }).projects[0].agents[0]
  assert.equal(get().status, 'Working')
  const message = 'Ready\n[CHECKPOINT] Review this change'
  appendFileSync(
    file,
    lines(
      event('agent_message', { message }),
      row('response_item', {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: message }],
      }),
      event('task_complete', { turn_id: 'turn-1', last_agent_message: message }),
    ) + '{"type":',
  )
  const a = get()
  assert.equal(a.status, 'Review')
  assert.equal(a.name, 'Fix toolbar')
  assert.equal(a.model, 'gpt-test')
  const info = await history(a)
  assert.equal(info.planRun, a.run)
  assert.equal(info.steps[0].text, 'Inspect')
  assert.deepEqual(info.checkpoints[0].files, ['toolbar.js'])
  assert.deepEqual(
    info.messages.map((m) => m.text),
    [message, 'Fix toolbar'],
  )
  assert.ok(!JSON.stringify(info).includes('private'))
  await assert.rejects(send(a, 'ok'), /CLI unavailable/)
  appendFileSync(file, '\n' + lines(event('task_started', { turn_id: 'turn-2' }), event('turn_aborted')))
  assert.equal(get().status, 'Failed')
})
test('completed worker records retain the manager link and are read-only', async (t) => {
  const { codex, claude } = setup(t)
  const manager = randomUUID(),
    worker = randomUUID(),
    primary = randomUUID()
  codex(manager)
  codex(
    worker,
    { parent_thread_id: manager, subagent_history_start_ordinal: 1, agent_nickname: 'Reed' },
    event('user_message', { message: 'inherited' }),
    event('task_started', { turn_id: 'child' }),
    event('task_complete', { last_agent_message: 'Done' }),
  )
  claude(primary, null, { type: 'user', uuid: 'prompt', message: { content: 'Delegate' } })
  claude(primary, 'abc123', {
    type: 'assistant',
    message: { content: 'Finished', stop_reason: 'end_turn' },
  })
  const p = standalone({ enabled }).projects[0]
  assert.equal(p.past.length, 2)
  const [a, b] = p.past
  assert.equal(a.parentId, 'codex:' + manager)
  assert.deepEqual(
    (await history(a)).messages.map((m) => m.text),
    ['Done'],
  )
  assert.equal(b.id, 'claude:' + primary + ':abc123')
  assert.equal(b.parentId, 'claude:' + primary)
  await assert.rejects(send(b, 'try'), /parent session/)
})
test('Claude extracts questions without exposing tool results, private thinking or linked files', async (t) => {
  const { claude } = setup(t)
  const primary = randomUUID()
  const file = claude(
    primary,
    null,
    { type: 'custom-title', customTitle: 'Design' },
    { type: 'user', uuid: 'user', message: { content: 'Review it' } },
    {
      type: 'assistant',
      message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'docs.md' } }] },
    },
    { type: 'user', message: { content: [{ type: 'tool_result', content: 'private' }] } },
    {
      type: 'assistant',
      message: {
        model: 'claude-test',
        content: [
          { type: 'thinking', thinking: 'private' },
          { type: 'text', text: '[QUESTION] Which color?' },
        ],
        stop_reason: 'end_turn',
      },
    },
  )
  symlinkSync(file, join(dirname(file), randomUUID() + '.jsonl'))
  const p = standalone({ enabled }).projects[0]
  assert.equal(p.agents.length, 1)
  const [a] = p.agents
  assert.equal(a.name, 'Design')
  assert.equal(a.status, 'Question')
  assert.equal(a.run, 'user')
  const info = await history(a)
  assert.deepEqual(
    info.messages.map((m) => m.text),
    ['[QUESTION] Which color?', 'Review it'],
  )
  assert.equal(info.checkpoints[0].status, 'Edit requested')
})

for (const source of enabled)
  test(source + ' resumes only the discovered idle session through a fake CLI', async (t) => {
    const { cwd, mock, codex, claude } = setup(t)
    const id = randomUUID()
    const path =
      source === 'codex'
        ? codex(
            id,
            {},
            row('turn_context', { sandbox_policy: { type: 'read-only' } }),
            event('task_complete', { turn_id: 'first' }),
          )
        : claude(id, null, {
            type: 'assistant',
            uuid: 'first',
            message: { content: 'Done', stop_reason: 'end_turn' },
          })
    mock(
      source,
      `const fs=require('node:fs'); fs.writeFileSync('receipt.json',JSON.stringify({args:process.argv.slice(2),input:fs.readFileSync(0,'utf8')}))`,
    )
    const get = () => standalone({ enabled: [source] }).projects[0].agents[0]
    const a = get()
    assert.equal(detection()[source], true)
    const input = '--flag \n ;; $PATH && test'
    await send(a, input)
    const receipt = JSON.parse(readFileSync(join(cwd, 'receipt.json'), 'utf8'))
    assert.ok(receipt.args.includes(id))
    assert.ok(receipt.args.includes(source === 'codex' ? 'resume' : '--resume'))
    assert.ok(receipt.args.includes(source === 'codex' ? 'read-only' : 'dontAsk'))
    assert.ok(!receipt.args.includes(input))
    assert.equal(receipt.input, input)
    await assert.rejects(send({ ...a, project: 'wrong' }, input), /no longer available/)
    appendFileSync(
      path,
      lines(
        source === 'codex'
          ? event('task_started', { turn_id: 'second' })
          : { type: 'user', sessionId: id, uuid: 'second', cwd, message: { content: 'next' } },
      ),
    )
    await assert.rejects(send(a, input), /changed/)
    await assert.rejects(send(get(), input), /in progress/)
  })

test('Claude session with a live process owner cannot start a second turn', async (t) => {
  const { mock, claude } = setup(t)
  const id = randomUUID()
  claude(id, null, {
    type: 'assistant',
    uuid: 'last',
    message: { content: 'Idle', stop_reason: 'end_turn' },
  })
  mock('claude', 'process.exit(1)')
  const read = () => standalone({ enabled: ['claude'] }).projects[0].agents[0]
  const before = read()
  const records = join(process.env.CLAUDE_CONFIG_DIR, 'sessions')
  mkdirSync(records)
  writeFileSync(
    join(records, process.pid + '.json'),
    JSON.stringify({ pid: process.pid, sessionId: id, status: 'busy' }),
  )
  await assert.rejects(send(before, 'no'), /already open/)
  assert.equal(read().status, 'Working')
  assert.ok(read().readonlyReason)
})

test('CLI rejection is surfaced and clears when the transcript advances', async (t) => {
  const { mock, codex } = setup(t)
  const path = codex(randomUUID(), {}, event('task_complete', { turn_id: 't1' }))
  mock('codex', 'process.stdin.resume(); process.stdin.on("end",()=>process.exit(1))')
  const read = () => standalone({ enabled: ['codex'] }).projects[0].agents[0]
  await assert.rejects(send(read(), 'update'), /Could not resume/)
  assert.equal(read().status, 'Failed')
  appendFileSync(path, lines(event('task_complete', { turn_id: 't2' })))
  assert.equal(read().status, 'Idle')
})

// A single raw block in a Zstandard frame works even on Node 22.14, which
// doesn't ship a Zstandard encoder.
function archive(path) {
  const data = readFileSync(path)
  assert.ok(data.length < 128 * 1024)
  const frame = Buffer.alloc(12)
  frame.writeUInt32LE(0xfd2fb528)
  frame[4] = 0xa0
  frame.writeUInt32LE(data.length, 5)
  frame.writeUIntLE(data.length * 8 + 1, 9, 3)
  writeFileSync(path + '.zst', Buffer.concat([frame, data]))
  rmSync(path)
}

async function indexed() {
  const read = () => standalone({ enabled: ['codex'] })
  for (let i = 0; i < 100; i++) {
    const snapshot = read()
    if (!snapshot.issues.some((s) => s.startsWith('Indexing'))) return snapshot
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  assert.fail('Codex indexing did not finish')
}

test('standalone Codex keeps compressed managers, worker history and live replacements together', async (t) => {
  const { codex } = setup(t)
  const manager = randomUUID()
  const worker = randomUUID()
  archive(codex(manager, {}, event('user_message', { message: 'Build recap' }), event('task_complete')))
  const meta = {
    source: { subagent: { thread_spawn: { parent_thread_id: manager, agent_nickname: 'Milo' } } },
    subagent_history_start_ordinal: 1,
  }
  archive(
    codex(
      worker,
      meta,
      event('user_message', { message: 'inherited' }),
      event('task_started', { turn_id: 'child' }),
      row('turn_context', { model: 'gpt-6.3-astra' }),
      event('task_complete', { last_agent_message: 'Export ready 🐾' }),
    ),
  )
  assert.deepEqual(standalone().projects, [])
  const { projects } = await indexed()
  assert.equal(projects.length, 1)
  const { agents, past } = projects[0]
  assert.equal(agents.length, 1)
  assert.equal(agents[0].name, 'Build recap')
  await assert.rejects(send(agents[0], 'hi'), /compressed session/)
  assert.equal(past.length, 1)
  assert.equal(past[0].parentId, agents[0].id)
  assert.equal(past[0].model, 'gpt-6.3-astra')
  assert.equal(past[0].name, 'Milo')
  assert.deepEqual(
    (await history(past[0])).messages.map((m) => m.text),
    ['Export ready 🐾'],
  )
  await assert.rejects(send(past[0], 'hi'), /parent session/)
  codex(
    worker,
    meta,
    event('user_message', { message: 'inherited' }),
    event('task_started', { turn_id: 'live' }),
  )
  const live = (await indexed()).projects[0]
  assert.equal(live.agents.length, 2)
  assert.equal(live.past.length, 0)
  assert.equal(live.agents.find((a) => a.nativeId === worker).run, 'live')
})

test('compressed Codex files respect T3 exclusion and isolate corrupt archives', async (t) => {
  const { codex } = setup(t)
  const manager = randomUUID()
  archive(codex(manager, { originator: 'T3 Code' }))
  codex(randomUUID(), { parent_thread_id: manager }, event('task_started'))
  const damaged = codex(randomUUID())
  archive(damaged)
  writeFileSync(damaged + '.zst', Buffer.alloc(64))
  codex(randomUUID(), {}, event('user_message', { message: 'Independent' }))
  const first = standalone({ enabled: ['codex'] })
  assert.deepEqual(
    first.projects[0].agents.map((a) => a.name),
    ['Independent'],
  )
  const { projects, issues } = await indexed()
  assert.deepEqual(
    projects[0].agents.map((a) => a.name),
    ['Independent'],
  )
  assert.ok(issues.some((s) => s.includes('Could not read 1 local codex')))
})

test('disabling Codex clears pending archives and ignores their stale results', async (t) => {
  const { codex } = setup(t)
  const id = randomUUID()
  archive(codex(id, {}, event('user_message', { message: 'Old task' })))
  assert.ok(standalone({ enabled: ['codex'] }).issues.some((s) => s.startsWith('Indexing')))
  assert.deepEqual(standalone(), { projects: [], issues: [] })
  archive(codex(id, {}, event('user_message', { message: 'Updated task' })))
  const { projects } = await indexed()
  assert.equal(projects[0].agents[0].name, 'Updated task')
  standalone()
  await assert.rejects(history(projects[0].agents[0]), /no longer available/)
})
