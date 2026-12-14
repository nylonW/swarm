import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'swarm-knowledge-'))
after(() => rmSync(root, { recursive: true, force: true }))
process.env.SWARM_DATA = root
const { knowledge, describe, context, resolveReport } = await import('../server/knowledge.js')
const project = (id) => ({ id, agents: [{ id: 'agent', name: 'Morgan', run: 'run-1' }] })
const view = (p, projects) => (op, params) =>
  knowledge(p, { action: 'knowledge', op, ...params }, projects)
const draft = { title: 'Project direction', body: 'Mobile first', pinned: true }

test('Page hierarchy and content search stay scoped. Earlier versions restore without replacing history.', async () => {
  const p = project('design')
  const book = view(p)
  const { id: pageId } = book('save', draft)
  const child = book('save', { title: 'Targets', body: 'Include OneHand usage', parentId: pageId })
  assert.equal(book('search', { query: 'oneHAND' })[0].id, child.id)
  assert.equal(describe(p).pages[0].body, undefined)
  assert.equal(context(p), '## Project direction\nMobile first')
  assert.throws(() => book('save', { ...draft, pageId, version: 1, parentId: child.id }), /itself/)
  assert.throws(() => book('save', { ...draft, pageId, version: 1, parentId: 'missing' }), /unavailable/)
  assert.throws(() => book('save', { ...draft, pageId }), /changed/)
  book('save', { ...draft, pageId, version: 1, body: 'Desktop first' })
  assert.throws(() => book('save', { ...draft, pageId, version: 1 }), /changed/)
  assert.equal(book('restore', { pageId, version: 2, fromVersion: 1 }).version, 3)
  assert.deepEqual(
    book('history', { pageId }).map(({ version }) => version),
    [3, 2, 1],
  )
  assert.equal(book('read', { pageId, version: 2 }).body, 'Desktop first')
  assert.match(context(p), /Mobile first/)
  const fresh = await import('../server/knowledge.js?reopened')
  assert.deepEqual(fresh.describe(p), describe(p))
})

test('Only explicit copies cross projects and never include private history, children or pins.', () => {
  const p = project('source'),
    q = project('other'),
    demo = { ...project('demo'), demo: true }
  const book = view(p, [p, q, demo])
  const { id: pageId } = book('save', draft)
  book('save', { title: 'Private', body: 'Private details', parentId: pageId })
  book('save', { ...draft, pageId, version: 1, title: 'New title' })
  assert.throws(() => view(q)('read', { pageId }), /unavailable/)
  assert.throws(() => view(q)('read', { pageId, version: 1 }), /unavailable/)
  assert.throws(() => view(q)('save', { ...draft, parentId: pageId }), /unavailable/)
  assert.throws(() => book('copy', { pageId, version: 1, toProject: q.id }), /changed/)
  assert.throws(() => book('copy', { pageId, version: 2, toProject: demo.id }), /different project/)
  const copied = book('copy', { pageId, version: 2, toProject: q.id })
  assert.equal(copied.version, 1)
  assert.notEqual(copied.id, pageId)
  assert.equal(copied.title, 'New title')
  assert.equal(describe(q).pages.length, 1)
  assert.equal(context(q), '')
  assert.deepEqual(view(q)('search', { query: 'Private' }), [])
})

test('Agent changes only enter shared context with approval, keeping attribution and preventing stale approvals.', () => {
  const p = project('product'),
    book = view(p)
  const { id: pageId } = book('save', draft)
  const update = { id: 'agent', pageId, title: draft.title, body: 'Tablet first', pinned: false }
  const first = book('propose', update)
  const other = book('propose', update)
  assert.doesNotMatch(context(p), /Tablet/)
  assert.equal(describe(p).proposals[0].body, undefined)
  assert.throws(() => view(project('external'))('proposal', { proposalId: first.id }), /unavailable/)
  assert.throws(() => book('propose', { ...update, id: 'ghost' }), /Agent unavailable/)
  book('review', { proposalId: first.id, accept: true })
  const result = book('read', { pageId })
  assert.equal(result.author, 'Morgan')
  assert.equal(result.agentId, 'agent')
  assert.match(context(p), /Tablet first/)
  assert.throws(() => book('review', { proposalId: first.id, accept: true }), /already reviewed/)
  assert.throws(() => book('review', { proposalId: other.id, accept: true }), /changed/)
  assert.equal(book('review', { proposalId: other.id, accept: false }).status, 'rejected')
  assert.throws(() => book('propose', { ...update, version: 1 }), /changed/)
  const newPage = book('propose', { ...draft, id: 'agent' })
  const accepted = book('review', { proposalId: newPage.id, accept: true })
  assert.equal(book('read', { pageId: accepted.pageId }).pinned, false)
  book('save', { ...draft, body: 'a'.repeat(8000) })
  assert.equal(context(p).length, 4000)
})

test('Reports bind to an actual agent and run, restrict evidence URLs and resolve exactly once.', () => {
  const p = project('engineering')
  const report = (values) =>
    knowledge(p, {
      action: 'report',
      kind: 'question',
      title: 'Which option?',
      body: 'Choose a provider',
      id: 'agent',
      ...values,
    })
  for (const kind of ['progress', 'manager']) {
    const entry = report({ kind })
    assert.equal(entry.status, 'info')
    assert.throws(() => resolveReport(p, entry.id, 'Yes'), /no longer pending/)
  }
  for (const kind of ['question', 'checkpoint', 'blocker', 'deliverable']) {
    const entry = report({
      kind,
      options: ['A', 'B'],
      evidence: ['https://example.org', 'tests passed'],
    })
    assert.equal(entry.status, 'pending')
    assert.equal(describe(p).reports[0].run, 'run-1')
    assert.equal(entry.agentName, 'Morgan')
    assert.throws(() => resolveReport(project('elsewhere'), entry.id, 'A'), /unavailable/)
    assert.equal(resolveReport(p, entry.id, 'B').decision, 'B')
    assert.equal(describe(p).reports[0].status, 'resolved')
    assert.throws(() => resolveReport(p, entry.id, 'A'), /no longer pending/)
  }
  assert.throws(() => report({ run: 'another' }), /run has changed/)
  assert.throws(() => report({ id: 'outside' }), /unavailable/)
  assert.throws(() => report({ evidence: ['javascript:alert(1)'] }), /HTTPS/)
  assert.throws(() => report({ options: ['Y', {}] }), /options/)
  assert.throws(() => report({ kind: 'other' }), /Unknown report/)
  const pending = report({ progress: 30 })
  const latest = report({ kind: 'progress', progress: 70, evidence: ['Tests: 50 passed'] })
  resolveReport(p, pending.id, 'Acknowledged')
  assert.deepEqual(describe(p).reports[0], latest)
})

test('Markdown formatting and pin order survive a save and the brief only uses approved pages.', () => {
  const p = project('documentation')
  const book = view(p)
  const page = book('save', { ...draft, body: '    npm test\n' })
  book('save', { title: 'Release checks', body: 'Sign-off required', pinned: true })
  book('propose', { id: 'agent', title: 'Hidden draft', body: 'Work in progress' })
  assert.equal(
    context(p),
    '## Release checks\nSign-off required\n\n## Project direction\n    npm test\n',
  )
  book('save', { pageId: page.id, version: page.version, pinned: false })
  assert.equal(context(p), '## Release checks\nSign-off required')
})
