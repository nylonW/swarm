import React, { useState } from 'react'
import { ChevronRight } from './GameIcons'
import { Person, Text } from './Shared'
import { date, roster } from './project'
const drafts = {
  'Request update': 'Summarize progress, work completed, open risks and what you need from me.',
  'More examples':
    'Show three distinct examples with trade-offs and your recommendation. Wait for my choice.',
  'Change style':
    'Keep the goal and change the style. Show two variations before continuing. My direction is ',
  'Request changes': 'Please revise this work and return with evidence. Change ',
  Reject: 'I reject this approach. Stop and propose alternatives. My reason is ',
  Appreciate: 'Great work. Keep this approach for similar tasks. What I especially liked was ',
}
export function Feedback({ write, review = false }) {
  return (
    <div className="flex wrap shortcuts">
      {Object.entries(drafts)
        .filter(([k]) => !review || !['Request update', 'Appreciate'].includes(k))
        .map(([label, text]) => (
          <button key={label} onClick={() => write(text)}>
            {label}
          </button>
        ))}
    </div>
  )
}
export function Reports({ projects, open, name, query = '', agent, manager }) {
  const [limit, more] = useState(20)
  const items = []
  for (const p of projects) {
    const { reports, proposals } = p.knowledge || { reports: [], proposals: [] }
    if (name === 'Inbox')
      for (const q of proposals.filter((q) => q.status === 'pending'))
        items.push({ ...q, kind: 'Handbook proposal', project: p.id, office: p.name, proposalId: q.id })
    const children =
      manager &&
      new Set(
        roster(p)
          .filter((a) => a.parentId === manager.id)
          .map((a) => a.id),
      )
    for (const r of reports) {
      if (manager && (r.kind !== 'manager' || !children.has(r.agentId))) continue
      if (agent && r.agentId !== agent.id) continue
      if (['Inbox', 'Questions', 'Work'].includes(name) && r.status !== 'pending') continue
      if (name === 'Questions' && !['question', 'blocker'].includes(r.kind)) continue
      if (name === 'Checkpoints' && !['checkpoint', 'deliverable'].includes(r.kind)) continue
      if (name === 'HQ' && r.kind !== 'manager' && r.status !== 'pending') continue
      items.push({ ...r, office: p.name, project: p.id })
    }
  }
  const found = items
    .filter((r) =>
      [r.title, r.agentName, r.office, r.kind, r.body]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort((a, b) => b.time.localeCompare(a.time))
  if (!found.length) return null
  return (
    <div className="stack">
      <h3>Reports · {found.length}</h3>
      {found.slice(0, limit).map((r) => (
        <button className="row" key={r.id} onClick={() => open(r.proposalId ? 'Handbook' : 'Report', r)}>
          <div className="entry">
            <p>
              {r.kind} · {r.office} · {r.agentName || r.author}
            </p>
            <b>{r.title}</b>
            <p>
              {date(r.time)} · {r.status}
            </p>
          </div>
          <ChevronRight />
        </button>
      ))}
      {found.length > limit && <button onClick={() => more(limit + 20)}>More reports</button>}
    </div>
  )
}
function Evidence({ api, p, r, index, fail }) {
  const [value, set] = useState(null)
  const item = r.evidence[index]
  if (/^https?:\/\//i.test(item))
    return (
      <a href={item} target="_blank" rel="noreferrer">
        {item} ↗
      </a>
    )
  if (!/\.(png|jpe?g|webp|patch|diff)$/i.test(item)) return <p>{item}</p>
  async function toggle() {
    if (value) return set(null)
    try {
      set(await api({ project: p.id, action: 'evidence', reportId: r.id, index }))
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <div className="stack">
      <button className="row" onClick={toggle}>
        {value ? 'Hide' : 'Preview'} · {item}
      </button>
      {value?.image && <img style={{ maxWidth: '100%' }} alt={item} src={value.image} />}
      {value?.text && (
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value.text}</pre>
      )}
    </div>
  )
}
export function Report({ p, payload, api, tell, fail, open, refresh }) {
  const [note, write] = useState(''),
    [busy, set] = useState(false)
  const r = p.knowledge.reports.find((r) => r.id === payload.id)
  if (!r) return <p>Report unavailable.</p>
  const a = roster(p).find((a) => a.id === r.agentId)
  const canSend = a && !a.settled && !a.readonlyReason && !a.waiting && (a.run ?? null) === r.run
  async function decide(message, local = false) {
    set(true)
    fail('')
    try {
      await api({ action: 'decide', project: p.id, id: r.agentId, reportId: r.id, message, local })
      await refresh()
      tell(local ? 'Decision recorded' : 'Decision sent')
    } catch (e) {
      fail(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <>
      <div className="stack card">
        <p>
          {p.name} · {r.kind} · {date(r.time)}
        </p>
        <h3>{r.title}</h3>
        <Text>{r.body}</Text>
        {r.progress != null && <progress value={r.progress} max={100} />}
        {r.evidence.length > 0 && <h3>Evidence</h3>}
        {r.evidence.map((v, index) => (
          <Evidence key={index} {...{ api, p, r, index, fail }} />
        ))}
      </div>
      {a && <Person a={a} open={open} />}
      {r.decision && (
        <div className="card stack">
          <h3>Decision · {date(r.resolvedAt)}</h3>
          <Text>{r.decision}</Text>
        </div>
      )}
      {r.status === 'pending' && (
        <>
          {!canSend && (
            <p>
              The original assignment is unavailable, busy or has changed. A local decision stays on this
              report for the team to read.
            </p>
          )}
          {r.options.map((o, i) => (
            <button className="row" key={i} onClick={() => write(o)}>
              {o}
            </button>
          ))}
          {['checkpoint', 'deliverable'].includes(r.kind) && (
            <>
              <div className="flex wrap">
                {canSend && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => decide('Approved. Continue to the next checkpoint.')}
                  >
                    Approve & continue
                  </button>
                )}
                <button disabled={busy} onClick={() => decide('Accepted as final.', true)}>
                  Accept as final
                </button>
              </div>
              <Feedback review write={write} />
            </>
          )}
          <textarea
            aria-label="Decision"
            placeholder="Answer, request changes or explain a decision…"
            value={note}
            onChange={(e) => write(e.target.value)}
          />
          <button
            className="primary"
            disabled={busy || !note.trim()}
            onClick={() => decide(note, !canSend)}
          >
            {canSend ? 'Send decision' : 'Record locally'}
          </button>
        </>
      )}
    </>
  )
}
