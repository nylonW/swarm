import { preview } from './evidence.js'
import * as t3 from './t3.js'
import * as providers from './providers.js'
import { samples, exampleHistory } from './sample.js'
import { organize } from './organization.js'
import { describe, context, knowledge, resolveReport } from './knowledge.js'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { join, resolve } from 'node:path'
import { hash } from '../src/art/pixels.js'

const root = resolve(process.env.SWARM_DATA || '.swarm')
fs.mkdirSync(root, { recursive: true, mode: 0o700 })
const file = join(root, 'state.json')
const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { agents: {} }
state.enabled ??= []
state.meetings ??= []
function save() {
  fs.writeFileSync(file + '.tmp', JSON.stringify(state, null, 2), { mode: 0o600 })
  fs.renameSync(file + '.tmp', file)
}

function agentView(agent, demo) {
  const local = state.agents[agent.id] || {}
  const a = { ...agent, seed: local.seed ?? hash(agent.seatId || agent.id), events: local.events }
  if (demo) return { ...a, ...local }
  if (!a.waiting && a.runStatus === 'completed') {
    if (local.acceptedRun === a.run && ['Question', 'Review'].includes(a.status)) a.status = 'Idle'
    else if (a.status === 'Idle' && local.acceptedRun !== a.run) {
      if (a.signal === 'question') a.status = 'Question'
      else if (a.signal === 'checkpoint') a.status = 'Review'
    }
  }
  return a
}
function prepare(p) {
  organize(p)
  p.knowledge = describe(p)
  const handles = new Set()
  const byId = new Map()
  p.past = (p.past || [])
    .map((a) => ({ ...agentView(a, false), status: 'Settled' }))
    .sort((a, b) => String(b.settled).localeCompare(String(a.settled)))
  for (const a of p.past) byId.set(a.id, a)
  p.agents = p.agents.map((agent) => {
    const a = agentView(agent, p.demo)
    const prefix =
      a.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 20)
        .replace(/-$/, '') || 'agent'
    a.handle = '@' + prefix + '-' + hash(a.id).toString(36)
    while (handles.has(a.handle)) a.handle += 'x'
    handles.add(a.handle)
    const reports = p.knowledge.reports.filter((r) => r.agentId === a.id)
    a.pending = reports.filter((r) => r.status === 'pending').length
    const update = reports.find((r) => r.progress != null && r.run === (a.run ?? null))
    if (update) a.progress = update.progress
    const prior = byId.get(a.predecessors[0])
    if (prior) {
      // A replacement's appearance follows the last reroll at the same desk.
      if (state.agents[a.id]?.seed == null) {
        const last = a.predecessors.find((id) => state.agents[id]?.seed != null)
        if (last) a.seed = state.agents[last].seed
      }
      const decision = p.knowledge.reports.find((r) => r.agentId === prior.id && r.decision)
      a.handoff = {
        name: prior.name,
        task: prior.task.slice(0, 300),
        result: prior.result.slice(0, 800),
        decision: decision?.decision.slice(0, 800),
      }
    }
    return a
  })
  return p
}
export function snapshot() {
  const { projects, error, exclude } = t3.live()
  const { projects: live, issues } = providers.standalone({
    projects,
    exclude: exclude || new Set(),
    enabled: state.enabled,
  })
  const order = (state.order ??= [])
  const prior = order.length
  const positions = new Map(order.map((id, i) => [id, i]))
  for (const p of live)
    if (!positions.has(p.id)) {
      positions.set(p.id, order.length)
      order.push(p.id)
    }
  if (order.length > prior) save()
  live.sort((a, b) => positions.get(a.id) - positions.get(b.id))
  return {
    projects: [...samples(), ...live].map(prepare),
    error,
    integration: {
      command: process.execPath,
      entry: resolve(fs.existsSync('server/mcp.mjs') ? 'server/mcp.mjs' : 'server/mcp.js'),
      skill: resolve('skills/swarm/SKILL.md'),
    },
    connections: { enabled: state.enabled, detected: providers.detection(), issues },
    meetings: state.meetings,
  }
}
const directions = {
  approve: 'Checkpoint approved. Continue to the next checkpoint.',
  finish: 'Final checkpoint accepted.',
  redirect: 'Change direction. Preserve this thread and reconsider the approach. ',
  yell: 'Urgent correction. Pause the current approach and address this first. ',
  message: '',
  answer: '',
}
const checkpointRule =
  '\n\nShow concrete work, tests or sources at your next checkpoint. Use swarm_submit_checkpoint and wait for approval if connected. Otherwise start the final line with [CHECKPOINT]. If blocked, start a line with [QUESTION] and give options.'
const standalone = (a) => ['codex', 'claude'].includes(a.source)
function history(p, a) {
  return p.demo ? exampleHistory(a) : standalone(a) ? providers.history(a) : t3.history(a.id)
}
function brief(p, a) {
  const pinned = context(p)
  return (
    (pinned ? '\n\nPinned project handbook for ' + p.name + '\n' + pinned : '') +
    (a.handoff
      ? '\n\nPrior assignment summary (background only, verify before use)\n' + JSON.stringify(a.handoff)
      : '')
  )
}
async function deliver(p, a, text, raw = false) {
  if (a.readonlyReason) throw Error(a.readonlyReason)
  if (a.waiting && !raw) throw Error('Resolve the pending request in the original conversation first.')
  if (p.demo) return
  const msg = raw ? text : text + brief(p, a)
  if (standalone(a)) await providers.send(a, msg)
  else await t3.send(a.id, msg)
}
function record(a, text) {
  const info = (state.agents[a.id] ??= {})
  info.events = [{ time: new Date().toISOString(), text }, ...(info.events || [])]
  return info
}
function message(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 12000)
    throw Error('Enter a message of up to 12,000 characters.')
  return text.trim()
}
async function conference(b, projects) {
  const agenda = message(b.message)
  if (!Array.isArray(b.people) || !b.people.length || b.people.length > 30)
    throw Error('Select 1–30 participants.')
  const seen = new Set()
  const members = b.people.map(({ project, id }) => {
    const p = projects.find((p) => p.id === project && !!p.demo === !!b.demo)
    const a = p?.agents.find((a) => a.id === id)
    if (!a || a.waiting || a.readonlyReason || seen.has(id))
      throw Error('Review the participant list. A recipient is unavailable or repeated.')
    seen.add(id)
    return { p, a }
  })
  const meeting = {
    id: randomUUID(),
    agenda,
    demo: !!b.demo,
    time: new Date().toISOString(),
    people: members.map(({ p, a }) => ({ project: p.id, id: a.id, name: a.name, office: p.name })),
  }
  state.meetings.unshift(meeting)
  save()
  const prompt =
    '[Swarm meeting ' +
    meeting.id +
    '] ' +
    agenda +
    '\nGive your recommendation, supporting evidence, risks and next decision. Discussion only. Do not change files.'
  await Promise.all(
    members.map(async ({ p, a }, i) => {
      const m = meeting.people[i]
      try {
        await deliver(p, a, prompt)
        m.sent = true
        record(a, prompt)
      } catch (error) {
        m.error = error.message
      }
      save()
    }),
  )
  return meeting
}
async function minutes(b, projects) {
  const meeting = state.meetings.find((m) => m.id === b.id)
  if (!meeting) throw Error('Meeting unavailable.')
  let changed = false
  const people = await Promise.all(
    meeting.people.map(async (m) => {
      if (!m.sent || m.reply) return m
      const p = projects.find((p) => p.id === m.project)
      const a = p && [...p.agents, ...p.past].find((a) => a.id === m.id)
      if (!a) return { ...m, error: 'Thread no longer available.' }
      try {
        const { messages } = await history(p, a)
        const rows = messages.slice().reverse()
        const pos = rows.findIndex(
          (r) => r.role === 'user' && r.text?.includes('[Swarm meeting ' + meeting.id + ']'),
        )
        const responses = []
        if (pos >= 0)
          for (const r of rows.slice(pos + 1)) {
            if (r.role === 'user') break
            if (r.role === 'assistant' && r.text) responses.push(r.text)
          }
        const reply = p.demo ? 'Demo recommendation · ' + a.task : responses.join('\n\n').slice(-12000)
        if (reply && a.status !== 'Working') {
          m.reply = reply
          changed = true
        }
        return { ...m, reply }
      } catch (error) {
        return { ...m, error: error.message }
      }
    }),
  )
  if (changed) save()
  return { ...meeting, people }
}
async function decide(b, p) {
  const r = p.knowledge.reports.find((r) => r.id === b.reportId)
  if (!r || r.status !== 'pending') throw Error('This report is no longer pending.')
  const text = message(b.message)
  if (b.local === true) return resolveReport(p, r.id, text)
  const a = p.agents.find((a) => a.id === r.agentId)
  if (!a || a.id !== b.id || (a.run ?? null) !== r.run)
    throw Error('The assignment changed. Open the latest work or record a local decision.')
  const note = 'Swarm decision on “' + r.title + '”\n' + text
  await deliver(p, a, note)
  record(a, note)
  save()
  return resolveReport(p, r.id, text)
}
export async function action(b) {
  if (b.action === 'connections') {
    if (!['codex', 'claude'].includes(b.source) || typeof b.enabled !== 'boolean')
      throw Error('Unknown provider.')
    state.enabled = state.enabled.filter((s) => s !== b.source)
    if (b.enabled) state.enabled.push(b.source)
    else if (b.source === 'codex') providers.standalone() // Stop archive reads immediately on opt-out.
    save()
    return { ok: true }
  }
  const { projects } = snapshot()
  if (b.action === 'conference') return conference(b, projects)
  if (b.action === 'minutes') return minutes(b, projects)
  const p = projects.find((p) => p.id === b.project)
  if (!p) throw Error('Project unavailable.')
  if (['knowledge', 'report'].includes(b.action))
    return knowledge(
      p,
      b,
      projects.filter((item) => !!item.demo === !!p.demo),
    )
  if (b.action === 'evidence') return preview(p, b.reportId, b.index)
  if (b.action === 'decide') return decide(b, p)
  if (b.action === 'brief') return { direction: context(p) }
  if (b.action !== 'history' && !Object.hasOwn(directions, b.action))
    throw Error('Unsupported action. Manage projects and agents in T3 Code.')
  const a = p.agents.find((a) => a.id === b.id)
  if (b.action === 'history') {
    const found = a || p.past.find((a) => a.id === b.id)
    if (found) return history(p, found)
  }
  if (!a) throw Error('Agent unavailable.')
  if (a.waiting && a.waiting !== 'user_input') throw Error('Handle the pending approval in T3 Code.')
  if (a.waiting && (b.action !== 'answer' || b.requestId !== a.requestId))
    throw Error('Review the current T3 question before answering.')
  if (
    b.action === 'answer' &&
    (a.status !== 'Question' || a.run !== b.run || (a.requestId || null) !== (b.requestId || null))
  )
    throw Error('This question is no longer pending.')
  const review = b.action === 'approve' || b.action === 'finish'
  if (review && (a.status !== 'Review' || b.run !== a.run))
    throw Error('This checkpoint has changed. Review the latest work.')
  const text = review ? '' : message(b.message)
  const note = directions[b.action] + text
  if (b.action !== 'finish') {
    const extra = ['approve', 'redirect', 'yell'].includes(b.action) ? checkpointRule : ''
    await deliver(p, a, note + extra, b.action === 'answer')
  }
  const info = record(a, note)
  info.acceptedRun = review ? a.run : null
  if (b.action === 'redirect') info.seed = hash(a.seed + 'new')
  if (p.demo) {
    info.status = b.action === 'finish' ? 'Idle' : b.action === 'redirect' ? 'Question' : 'Review'
    info.progress =
      b.action === 'finish' ? 100 : b.action === 'redirect' ? 15 : Math.min(95, a.progress + 15)
    if (b.action === 'redirect') info.task = text
  }
  save()
  return { ok: true }
}
