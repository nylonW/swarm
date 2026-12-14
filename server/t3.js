import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'

const home = process.env.T3CODE_HOME || join(homedir(), '.t3')
const data = join(home, 'userdata')
const versions = join(home, 'runtime', 'versions')
const binary =
  process.env.T3_BIN ||
  (existsSync(versions) &&
    readdirSync(versions)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .reverse()
      .map((v) => join(versions, v, 't3'))
      .find(existsSync)) ||
  't3'
let db
export function vendor(value) {
  if (/neon/i.test(value)) return 'NEON'
  if (/gemini|antigravity/i.test(value)) return 'Gemini'
  if (/claude|anthropic/i.test(value)) return 'Claude'
  if (/codex|gpt|openai/i.test(value)) return 'OpenAI'
  return 'Other'
}
function hasTable(name) {
  return !!db
    .prepare("select 1 from sqlite_master where type='table' and name=?")
    .get('orchestration_v2_projection_' + name)
}

function providers(exclude) {
  const active = new Map()
  if (!hasTable('provider_threads')) return active
  // Exclude every provider conversation, including previous providers after a handoff.
  const rows = db
    .prepare(
      `select thread_id id,
      json_extract(payload_json,'$.id') providerId,
      json_extract(payload_json,'$.nativeThreadRef.nativeId') nativeId,
      json_extract(payload_json,'$.contextUsage.usedTokens') usage
    from orchestration_v2_projection_provider_threads
    order by json_extract(payload_json,'$.updatedAt') desc`,
    )
    .all()
  for (const row of rows) {
    if (row.nativeId) exclude.add(row.nativeId)
    if (!active.has(row.id)) active.set(row.id, row)
    if (row.providerId) active.set(row.providerId, row)
  }
  return active
}

function delegations(exclude) {
  const latest = new Map()
  if (!hasTable('subagents')) return latest
  const rows = db
    .prepare(
      `select thread_id parentId, child_thread_id id, origin, status delegationStatus,
      json_extract(payload_json,'$.nativeTaskRef.nativeId') nativeTask,
      json_extract(payload_json,'$.model') model,
      substr(json_extract(payload_json,'$.prompt'),1,600) task,
      substr(json_extract(payload_json,'$.progress'),1,600) reportProgress,
      substr(json_extract(payload_json,'$.result'),1,800) result
    from orchestration_v2_projection_subagents
    where child_thread_id is not null order by updated_at desc`,
    )
    .all()
  for (const row of rows) {
    // Codex task references can be prefixed with the spawning tool call ID.
    if (row.nativeTask) {
      row.nativeId = row.nativeTask.split(':').at(-1)
      if (row.nativeId) exclude.add(row.nativeId)
    }
    if (!latest.has(row.id)) latest.set(row.id, row)
  }
  return latest
}

const running = new Set(['running', 'queued', 'starting', 'preparing', 'waiting'])
function decorate(
  { providerId, creationSource, lastMessage, steps, ...a },
  providerRows,
  delegates,
  env,
) {
  const delegation = delegates.get(a.id)
  const provider = providerRows.get(providerId) || providerRows.get(a.id)
  a.source = 't3'
  a.parentId = delegation?.parentId || a.parentId
  a.origin =
    delegation?.origin || (a.parentId && creationSource === 'provider' ? 'provider_native' : null)
  a.delegationStatus = delegation?.delegationStatus || null
  a.nativeId = provider?.nativeId || delegation?.nativeId || null
  a.usage = provider?.usage ?? null
  a.model ||= delegation?.model
  a.provider = vendor(a.model + ' ' + a.instance)
  a.link = env ? 'https://app.t3.codes/threads/' + env + '/' + a.id : null
  const working = running.has(a.runStatus) || running.has(a.delegationStatus)
  if (working) a.settled = null
  a.status = a.waiting
    ? 'Question'
    : working
      ? 'Working'
      : [a.runStatus, a.delegationStatus].includes('failed')
        ? 'Failed'
        : 'Idle'
  a.task = delegation?.task || a.task || a.name
  a.result = delegation?.result || (a.runStatus === 'completed' ? lastMessage?.slice(0, 800) : '') || ''
  a.reportProgress = delegation?.reportProgress || ''
  a.summary = (a.result || a.reportProgress || lastMessage || '').slice(0, 240)
  a.plan = JSON.parse(steps || '[]')
  if (a.runStatus === 'completed') {
    const text = lastMessage?.trim() || ''
    if (/^\[question\]/im.test(text)) a.signal = 'question'
    else if (/^\[checkpoint\]/im.test(text)) a.signal = 'checkpoint'
  }
  if (a.origin === 'provider_native')
    a.readonlyReason = 'This worker is managed by its provider. Send instructions to its manager.'
  else if (a.settled || (a.parentId && !working && !a.waiting && !a.signal && a.delegationStatus))
    a.readonlyReason = 'This assignment has ended. Ask its manager to continue the work.'
  return a
}

export function live() {
  const exclude = new Set()
  if (!existsSync(join(data, 'statev2.sqlite')))
    return { projects: [], exclude, error: 'No local T3 database found.' }
  try {
    db ??= new DatabaseSync(join(data, 'statev2.sqlite'), { readOnly: true })
    const projects = db
      .prepare(
        'select project_id id,title name,workspace_root path from projection_projects where archived_at is null and deleted_at is null order by created_at desc',
      )
      .all()
    const env = existsSync(join(data, 'environment-id'))
      ? readFileSync(join(data, 'environment-id'), 'utf8').trim()
      : ''
    const delegates = delegations(exclude)
    const providerRows = providers(exclude)
    const agents = db
      .prepare(
        `select t.thread_id id, t.project_id project, t.title name,
      t.provider_instance_id instance, t.created_at created, t.updated_at updated,
      json_extract(t.payload_json,'$.modelSelection.model') model,
      json_extract(t.payload_json,'$.activeProviderThreadId') providerId,
      json_extract(t.payload_json,'$.worktreePath') worktreePath,
      json_extract(t.payload_json,'$.settledAt') settled,
      json_extract(t.payload_json,'$.creationSource') creationSource,
      case when json_extract(t.payload_json,'$.lineage.relationshipToParent')='subagent'
        then json_extract(t.payload_json,'$.lineage.parentThreadId') end parentId,
      r.status runStatus,r.run_id run,r.requested_at requested,
      q.kind waiting,q.runtime_request_id requestId,
      (select substr(json_extract(m.payload_json,'$.text'),1,600)
        from orchestration_v2_projection_messages m where m.run_id=r.run_id and m.role='user'
        order by m.created_at desc limit 1) task,
      (select json_extract(m.payload_json,'$.text')
        from orchestration_v2_projection_messages m where m.run_id=r.run_id and m.role='assistant'
        order by m.created_at desc limit 1) lastMessage,
      (select json_extract(i.payload_json,'$.steps')
        from orchestration_v2_projection_turn_items i where i.thread_id=t.thread_id and i.run_id=r.run_id and i.type='todo_list'
        order by i.updated_at desc limit 1) steps
      from orchestration_v2_projection_threads t
      left join orchestration_v2_projection_runs r on r.run_id=(
        select run_id from orchestration_v2_projection_runs where thread_id=t.thread_id
        order by (status in ('running','queued','starting','preparing','waiting')) desc,ordinal desc limit 1)
      left join orchestration_v2_projection_runtime_requests q on q.runtime_request_id=(
        select runtime_request_id from orchestration_v2_projection_runtime_requests
        where thread_id=t.thread_id and status='pending' order by created_at desc limit 1)
      where t.archived_at is null and t.deleted_at is null order by t.created_at`,
      )
      .all()
    const byId = new Map()
    for (const p of projects) {
      p.agents = []
      p.past = []
      byId.set(p.id, p)
    }
    for (const row of agents) {
      const p = byId.get(row.project)
      if (!p) continue
      const a = decorate(row, providerRows, delegates, env)
      if (a.settled) p.past.push(a)
      else p.agents.push(a)
    }
    return { projects, exclude, error: null }
  } catch (e) {
    return { projects: [], exclude, error: 'T3 sync unavailable. ' + e.message }
  }
}

export function history(id) {
  const messages = db
    .prepare(
      `select role, json_extract(payload_json,'$.text') text, created_at time,run_id run from orchestration_v2_projection_messages where thread_id=? and role in ('assistant','user') order by created_at desc limit 80`,
    )
    .all(id)
  const checkpoints = db
    .prepare(
      `select status,captured_at time,json_extract(payload_json,'$.files') files from orchestration_v2_projection_checkpoints where thread_id=? order by captured_at desc limit 30`,
    )
    .all(id)
    .map((c) => ({ ...c, files: JSON.parse(c.files || '[]') }))
  const pending = db
    .prepare(
      `select json_extract(t.payload_json,'$.questions') questions, q.runtime_request_id requestId
  from orchestration_v2_projection_runtime_requests q join orchestration_v2_projection_turn_items t
  on t.thread_id=q.thread_id and t.type='user_input_request' and json_extract(t.payload_json,'$.requestId')=q.runtime_request_id
  where q.thread_id=? and q.status='pending' and q.kind='user_input' order by q.created_at desc limit 1`,
    )
    .get(id)
  const plan = db
    .prepare(
      `select json_extract(payload_json,'$.steps') steps,run_id run
   from orchestration_v2_projection_turn_items where thread_id=? and type='todo_list' order by updated_at desc limit 1`,
    )
    .get(id)
  return {
    messages,
    checkpoints,
    requestId: pending?.requestId,
    questions: JSON.parse(pending?.questions || '[]'),
    steps: JSON.parse(plan?.steps || '[]'),
    planRun: plan?.run,
  }
}
function execute(bin, args, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { timeout: 45000, env: process.env })
    let out = '',
      err = ''
    child.stdout.on('data', (data) => (out += data))
    child.stderr.on('data', (data) => (err += data))
    child.on('error', reject)
    child.on('close', (code) =>
      code === 0
        ? resolve(out)
        : reject(new Error(err.slice(0, 320) || 'Command failed. Check T3 Code.')),
    )
    child.stdin.on('error', () => {})
    child.stdin.end(input)
  })
}
export const send = (id, message) => execute(binary, ['thread', 'send', id, '-', '--json'], message)
