import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const root = resolve(process.env.SWARM_DATA || '.swarm')
mkdirSync(root, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(resolve(root, 'knowledge.sqlite'))
db.exec(`
  PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS records (
    project TEXT, kind TEXT, id TEXT, data TEXT NOT NULL, PRIMARY KEY(project, kind, id)
  );
  CREATE TABLE IF NOT EXISTS revisions (
    project TEXT, id TEXT, version INTEGER, data TEXT NOT NULL, PRIMARY KEY(project, id, version)
  );
`)

const fetchOne = db.prepare('SELECT data FROM records WHERE project=? AND kind=? AND id=?')
const reports = db.prepare(
  "SELECT data FROM records WHERE project=? AND kind='report' ORDER BY rowid DESC",
)
const fetchAll = db.prepare(
  "SELECT data FROM records WHERE project=? AND kind='page' ORDER BY rowid DESC",
)
const pinned = db.prepare(
  "SELECT data FROM records WHERE project=? AND kind='page' AND json_extract(data, '$.pinned') ORDER BY rowid DESC",
)
// Polling the city should not allocate every page body or old revision in JavaScript.
const excerpt =
  "json_remove(data, '$.body') AS data, substr(json_extract(data, '$.body'), 1, 140) AS excerpt"
const summaries = db.prepare(
  `SELECT ${excerpt} FROM records WHERE project=? AND kind=? ORDER BY rowid DESC`,
)
const store = db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?,?)')
const update = db.prepare('UPDATE records SET data=? WHERE project=? AND kind=? AND id=?')
const archive = db.prepare('INSERT INTO revisions VALUES (?,?,?,?)')
const revision = db.prepare('SELECT data FROM revisions WHERE project=? AND id=? AND version=?')
const history = db.prepare(
  `SELECT ${excerpt} FROM revisions WHERE project=? AND id=? ORDER BY version DESC`,
)

function transaction(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

const now = () => new Date().toISOString()
const parse = (row) => JSON.parse(row.data)
const summary = (row) => ({ ...parse(row), excerpt: row.excerpt.replace(/\s+/g, ' ') })
function get(p, kind, id) {
  const row = typeof id === 'string' && fetchOne.get(p.id, kind, id)
  if (!row) throw Error('This ' + kind + ' is unavailable in this project.')
  return parse(row)
}
function put(p, kind, item) {
  // Resolving an old report must not move its progress ahead of a newer run update.
  if (item.resolvedAt || item.reviewedAt) update.run(JSON.stringify(item), p.id, kind, item.id)
  else store.run(p.id, kind, item.id, JSON.stringify(item))
  return item
}

function text(value, field, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit)
    throw Error('Enter ' + field + ' of up to ' + limit + ' characters.')
  return value.trim()
}
function markdown(body) {
  // Leading whitespace and line endings can change the meaning of Markdown.
  text(body, 'page content', 64000)
  return body
}
function items(values = [], field) {
  if (!Array.isArray(values) || values.length > 16)
    throw Error('Use up to 16 entries for ' + field + '.')
  return values.map((value) => {
    const item = text(value, field, 2048)
    if (field === 'evidence' && /^[a-z][a-z0-9+.-]*:\S/i.test(item)) {
      if (!/^https?:\/\//i.test(item) || !URL.canParse(item))
        throw Error('Use HTTP or HTTPS links for evidence.')
    }
    return item
  })
}
function actor(p, b) {
  const agent = p.agents.find((a) => a.id === b.id)
  if (!agent) throw Error('Agent unavailable in this project.')
  if (b.run != null && b.run !== agent.run) throw Error('The active run has changed.')
  return agent
}

const informational = ['progress', 'manager']
const reviewable = ['checkpoint', 'question', 'blocker', 'deliverable']
function report(p, b) {
  const a = actor(p, b)
  const pending = reviewable.includes(b.kind)
  if (!pending && !informational.includes(b.kind)) throw Error('Unknown report kind.')
  if (b.progress != null && (!Number.isInteger(b.progress) || b.progress < 0 || b.progress > 100))
    throw Error('Progress must be a percentage from 0 to 100.')
  return put(p, 'report', {
    id: randomUUID(),
    agentId: a.id,
    agentName: a.name,
    run: a.run ?? null,
    kind: b.kind,
    title: text(b.title, 'a report title', 160),
    body: text(b.body, 'a report', 12000),
    evidence: items(b.evidence, 'evidence'),
    options: items(b.options, 'options'),
    progress: b.progress ?? null,
    status: pending ? 'pending' : 'info',
    time: now(),
  })
}

export function resolveReport(p, reportId, decision) {
  return transaction(() => {
    const item = get(p, 'report', reportId)
    if (item.status !== 'pending') throw Error('This report is no longer pending.')
    return put(p, 'report', {
      ...item,
      status: 'resolved',
      decision: text(decision, 'a decision', 12000),
      resolvedAt: now(),
    })
  })
}

function match({ body, ...meta }, query) {
  const start = Math.max(0, body.toLowerCase().indexOf(query) - 42)
  return { ...meta, excerpt: (start ? '…' : '') + body.slice(start, start + 140).replace(/\s+/g, ' ') }
}

export function describe(p) {
  return {
    pages: summaries
      .all(p.id, 'page')
      .map(summary)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    proposals: summaries.all(p.id, 'proposal').map(summary),
    reports: reports.all(p.id).map(parse),
  }
}

export function context(p) {
  let result = ''
  for (const row of pinned.iterate(p.id)) {
    const page = parse(row)
    result += (result ? '\n\n' : '') + '## ' + page.title + '\n' + page.body
    if (result.length > 4000) return result.slice(0, 3999) + '…'
  }
  return result
}

function readPage(p, pageId, version) {
  if (version == null) return get(p, 'page', pageId)
  const row =
    typeof pageId === 'string' && Number.isInteger(version) && revision.get(p.id, pageId, version)
  if (!row) throw Error('Page version unavailable.')
  return parse(row)
}
function current(p, id, expected) {
  const page = get(p, 'page', id)
  if (page.version !== expected) throw Error('This page has changed. Review the latest version first.')
  return page
}
function save(p, previous, draft, change, author = 'Boss', agentId = null) {
  const parentId = draft.parentId ?? null
  let depth = 0
  for (let id = parentId; id != null; id = get(p, 'page', id).parentId) {
    if (id === previous?.id) throw Error('A page cannot contain itself.')
    if (++depth > 64) throw Error('Too many nested pages.')
  }
  if (draft.pinned !== undefined && typeof draft.pinned !== 'boolean')
    throw Error('Invalid pin setting.')
  const page = {
    id: previous?.id || randomUUID(),
    version: (previous?.version || 0) + 1,
    title: text(draft.title, 'a page title', 160),
    body: markdown(draft.body),
    parentId,
    pinned: draft.pinned ?? false,
    author,
    agentId,
    time: now(),
    change,
  }
  archive.run(p.id, page.id, page.version, JSON.stringify(page))
  return put(p, 'page', page)
}
function propose(p, b) {
  const a = actor(p, b)
  const page = b.pageId == null ? null : get(p, 'page', b.pageId)
  if (b.version != null && b.version !== page?.version)
    throw Error('This page has changed. Read it again.')
  return put(p, 'proposal', {
    id: randomUUID(),
    pageId: page?.id ?? null,
    version: page?.version ?? null,
    status: 'pending',
    author: a.name,
    agentId: a.id,
    run: a.run ?? null,
    time: now(),
    title: text(b.title, 'a page title', 160),
    body: markdown(b.body),
  })
}
function review(p, b) {
  const proposal = get(p, 'proposal', b.proposalId)
  if (proposal.status !== 'pending') throw Error('This proposal was already reviewed.')
  if (typeof b.accept !== 'boolean') throw Error('Accept or reject the proposed changes.')
  if (b.accept) {
    const prev = proposal.pageId ? current(p, proposal.pageId, proposal.version) : null
    const page = save(
      p,
      prev,
      { ...prev, title: proposal.title, body: proposal.body },
      'Approved by Boss',
      proposal.author,
      proposal.agentId,
    )
    proposal.pageId = page.id
  }
  return put(p, 'proposal', {
    ...proposal,
    status: b.accept ? 'accepted' : 'rejected',
    reviewedAt: now(),
  })
}

export function knowledge(p, b, projects = []) {
  if (b.project != null && p.id !== b.project) throw Error('Project mismatch.')
  if (b.action === 'report') return report(p, b)
  if (b.action !== 'knowledge') throw Error('Unsupported request.')
  switch (b.op) {
    case 'read':
      return readPage(p, b.pageId, b.version)
    case 'history':
      get(p, 'page', b.pageId)
      return history.all(p.id, b.pageId).map(summary)
    case 'search': {
      const query = typeof b.query === 'string' ? b.query.toLowerCase().trim() : ''
      return fetchAll
        .all(p.id)
        .map(parse)
        .filter(
          ({ title, body }) => title.toLowerCase().includes(query) || body.toLowerCase().includes(query),
        )
        .map((page) => match(page, query))
    }
    case 'proposal':
      return get(p, 'proposal', b.proposalId)
    case 'propose':
      return propose(p, b)
    case 'review':
      return transaction(() => review(p, b))
    case 'save':
      return transaction(() => {
        const page = b.pageId == null ? null : current(p, b.pageId, b.version)
        return save(p, page, { ...page, ...b }, page ? 'Edited' : 'Created')
      })
    case 'restore':
      return transaction(() => {
        const page = current(p, b.pageId, b.version)
        if (!Number.isInteger(b.fromVersion) || b.fromVersion >= page.version)
          throw Error('Select an earlier version.')
        return save(p, page, readPage(p, b.pageId, b.fromVersion), 'Restored v' + b.fromVersion)
      })
    case 'copy':
      return transaction(() => {
        const page = current(p, b.pageId, b.version)
        const target = projects.find((item) => item.id === b.toProject)
        if (!target || target.id === p.id || !!target.demo !== !!p.demo)
          throw Error('Choose a different project in this city.')
        return save(target, null, { title: page.title, body: page.body }, 'Copied by Boss')
      })
    default:
      throw Error('Unknown handbook action.')
  }
}
