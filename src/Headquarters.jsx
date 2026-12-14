import React, { useEffect, useState } from 'react'
import { Book, Crown, UsersRound, ChevronRight } from './GameIcons'
import { Mark } from './Marks'
import { Person, Text } from './Shared'
import { Reports } from './Reports'
import { attentionCount, date, roster, lead } from './project'
export function HQ({ open, projects, visit, data, demo }) {
  const [query, search] = useState('')
  const cutoff = Date.now() - 12 * 3600000
  const digest = projects
    .map((p) => {
      const working = p.agents.filter((a) => a.status === 'Working')
      const stale = working.filter((a) => Date.parse(a.updated) < Date.now() - 3600000)
      const attention = attentionCount(p)
      const blocked = p.knowledge.reports.filter(
        (r) => r.kind === 'blocker' && r.status === 'pending',
      ).length
      const usage = working.reduce((n, a) => n + (Number(a.usage) || 0), 0)
      const recent = roster(p)
        .filter(
          (a) =>
            Date.parse(a.settled || a.updated) > cutoff &&
            (a.settled || a.runStatus === 'completed') &&
            a.summary,
        )
        .sort((a, b) => Date.parse(b.settled || b.updated) - Date.parse(a.settled || a.updated))
      return { p, working, stale, attention, blocked, usage, recent }
    })
    .sort((a, b) => b.attention - a.attention || b.working.length - a.working.length)
  const meetings = data.meetings.filter((m) => m.demo === demo)
  return (
    <>
      <div className="card stack">
        <div className="flex">
          <Crown />
          <h3>Headquarters</h3>
        </div>
        <div className="ledger">
          {[
            ['Projects', projects.length],
            ['Working', digest.reduce((n, d) => n + d.working.length, 0)],
            ['Inbox', digest.reduce((n, d) => n + d.attention, 0)],
          ].map(([label, n]) => (
            <button
              key={label}
              onClick={() =>
                open(label === 'Working' ? 'Agents' : label, {
                  filter: label === 'Working' ? 'Working' : undefined,
                })
              }
            >
              <strong>{n}</strong>
              {label}
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => open('Meeting')}>
          Call HQ meeting
        </button>
      </div>
      {meetings.length > 0 && (
        <details>
          <summary>Meeting notes · {meetings.length}</summary>
          <div className="stack">
            {meetings.map((m) => (
              <button key={m.id} className="row" onClick={() => open('Meeting', m)}>
                <div className="entry">
                  <b>{m.agenda}</b>
                  <p>
                    {date(m.time)} · {m.people.length} invited
                  </p>
                </div>
              </button>
            ))}
          </div>
        </details>
      )}
      <input
        placeholder="Find an office…"
        aria-label="Find an office"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {digest
        .filter(({ p }) => p.name.toLowerCase().includes(query.toLowerCase()))
        .map(({ p, working, stale, attention, blocked, usage, recent }) => (
          <section className="card stack" key={p.id}>
            <button className="row" onClick={() => visit(p.id)}>
              <Mark i={p.style} />
              <div className="entry">
                <b>{p.name}</b>
                <p>
                  {working.length} working · {attention} need attention
                </p>
              </div>
              <ChevronRight />
            </button>
            {lead(p) && <Person a={lead(p)} open={open} caption="Project manager" />}
            {usage > 0 && <p>{usage.toLocaleString()} context tokens in active threads</p>}
            {blocked > 0 && <p>{blocked} open blockers</p>}
            {stale.map((a) => (
              <button key={a.id} onClick={() => open('Agent', a)}>
                {a.name} · quiet for over 1h
              </button>
            ))}
            <div className="flex wrap shortcuts">
              <button onClick={() => open('Team', { project: p.id })}>
                <UsersRound />
                Team
              </button>
              <button onClick={() => open('Handbook', { project: p.id })}>
                <Book />
                Handbook
              </button>
              {attention > 0 && (
                <button onClick={() => open('Inbox', { project: p.id })}>Inbox · {attention}</button>
              )}
            </div>
            {!!recent.length && (
              <details>
                <summary>Results in the last 12h · {recent.length}</summary>
                {recent.map((a) => (
                  <button className="row" key={a.id} onClick={() => open('Agent', a)}>
                    <div className="entry">
                      <b>{a.name}</b>
                      <p>{a.summary.slice(0, 200)}</p>
                    </div>
                  </button>
                ))}
              </details>
            )}
            <Reports projects={[p]} name="HQ" open={open} />
          </section>
        ))}
    </>
  )
}
export function Meeting({ projects, payload, api, refresh, open, demo, fail }) {
  const [selected, select] = useState([]),
    [agenda, write] = useState(payload?.agenda || ''),
    [busy, set] = useState(false),
    [minutes, load] = useState(payload?.people ? payload : null),
    [all, expand] = useState(false)
  const id = payload?.id
  const candidates = projects
    .filter((p) => !payload?.project || p.id === payload.project)
    .flatMap((p) =>
      p.agents
        .filter(
          (a) =>
            !a.readonlyReason &&
            !a.waiting &&
            (all ||
              (payload?.project
                ? !payload.department || payload.department === a.department
                : a.manager)),
        )
        .map((a) => ({ ...a, office: p.name })),
    )
  useEffect(() => {
    if (!id) return
    let alive = true
    const sync = () =>
      api({ action: 'minutes', id })
        .then((m) => {
          if (alive) load(m)
        })
        .catch((e) => {
          if (alive) fail(e.message)
        })
    sync()
    const timer = setInterval(sync, 8000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [id])
  async function send() {
    set(true)
    fail('')
    try {
      const m = await api({
        action: 'conference',
        demo,
        message: agenda,
        people: selected.map(({ project, id }) => ({ project, id })),
      })
      await refresh()
      open('Meeting', m)
    } catch (e) {
      fail(e.message)
    } finally {
      set(false)
    }
  }
  if (minutes)
    return (
      <>
        <button onClick={() => open('HQ')}>← Headquarters</button>
        <h3>{minutes.agenda}</h3>
        <p>{date(minutes.time)} · Responses stay in their original threads.</p>
        {minutes.people.map((m) => (
          <div className="card stack" key={m.id}>
            <h3>
              {m.office} · {m.name}
            </h3>
            <Text>{m.error || m.reply || (m.sent ? 'Waiting for reply…' : 'Delivery unconfirmed')}</Text>
            <button onClick={() => open('Agent', m)}>Open conversation</button>
          </div>
        ))}
        {minutes.people.some((m) => m.reply) && (
          <button
            onClick={() =>
              open('Meeting', {
                agenda:
                  'Follow up on ' +
                  minutes.agenda +
                  '\n\n' +
                  minutes.people
                    .filter((m) => m.reply)
                    .map((m) => m.office + ' · ' + m.name + '\n' + m.reply)
                    .join('\n\n'),
              })
            }
          >
            Draft a follow-up with replies
          </button>
        )}
        <button onClick={() => open('Meeting')}>New discussion</button>
      </>
    )
  return (
    <>
      <h3>{payload?.project ? payload.department || 'Project team' : 'Project managers'}</h3>
      <textarea
        placeholder="What should everyone discuss?"
        value={agenda}
        onChange={(e) => write(e.target.value)}
      />
      {payload?.agenda && (
        <p>Review and remove any private details before sharing these replies with another office.</p>
      )}
      {agenda.length > 12000 && <p>Shorten the agenda to 12,000 characters before sending.</p>}
      <p>
        Each selected person receives this agenda and their own project brief. You can compare replies
        here. No automatic forwarding.
      </p>
      <button
        className="primary"
        disabled={!selected.length || busy || !agenda.trim() || agenda.length > 12000}
        onClick={send}
      >
        {busy ? 'Sending…' : 'Send agenda · ' + selected.length}
      </button>
      <label className="flex">
        <input
          type="checkbox"
          checked={all}
          onChange={() => {
            expand(!all)
            select([])
          }}
        />
        Include all available teammates
      </label>
      {!candidates.length && <p>No available participants in this group.</p>}
      {candidates.map((a) => (
        <label key={a.id} className="card flex">
          <input
            type="checkbox"
            checked={selected.some((x) => x.id === a.id)}
            onChange={(e) =>
              select(e.target.checked ? [...selected, a] : selected.filter((x) => x.id !== a.id))
            }
          />
          <div className="entry">
            <b>{a.name}</b>
            <p>
              {a.office} · {a.role} · {a.provider}
            </p>
          </div>
        </label>
      ))}
    </>
  )
}
