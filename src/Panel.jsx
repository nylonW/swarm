import React, { useState } from 'react'
import { Check, ChevronRight } from './GameIcons'
import { Portrait } from './Shared'
import { uniforms } from './Sprite'
import { Mark } from './Marks'
import { Handbook } from './Handbook'
import { HQ, Meeting } from './Headquarters'
import { Reports, Report } from './Reports'
import { Team, Connections } from './Team'
import { Profile } from './Profile'
import { needsAttention } from './project'
function Directory({ payload, name, projects, open, visit }) {
  const [query, search] = useState(''),
    [filter, set] = useState(payload?.filter || 'All'),
    [limit, more] = useState(40)
  const matches = (s) => s.toLowerCase().includes(query.toLowerCase())
  const inbox = name === 'Inbox',
    past = name === 'Past work'
  const names = new Map(projects.map((p) => [p.id, p.name]))
  const scoped = payload?.project ? projects.filter((p) => p.id === payload.project) : projects
  const roster = scoped.flatMap((p) =>
    past
      ? p.past || []
      : ['Checkpoints', 'Marketing'].includes(name)
        ? [...p.agents, ...(p.past || [])]
        : p.agents,
  )
  const filtered = roster
    .filter(
      (a) =>
        (!inbox || needsAttention(a)) &&
        (name !== 'Questions' || a.status === 'Question') &&
        (name !== 'Marketing' || a.marketing) &&
        (filter === 'All' || a.status === filter) &&
        matches(
          [a.name, a.handle, a.department, a.provider, a.role, a.model, names.get(a.project)].join(' '),
        ),
    )
    .sort((a, b) => Number(b.status === 'Review') - Number(a.status === 'Review'))
  return (
    <>
      <input
        autoFocus
        aria-label="Search projects and agents"
        placeholder="Search projects, people, models…"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {name === 'Search' &&
        projects
          .filter((p) => matches([p.name, p.path].join(' ')))
          .map((p) => (
            <button key={p.id} className="row" onClick={() => visit(p.id)}>
              <Mark i={p.style} />
              {p.name}
              <div className="push" />
              <ChevronRight />
            </button>
          ))}
      {payload?.project && <p>{names.get(payload.project)}</p>}
      {['Inbox', 'Checkpoints', 'Questions'].includes(name) && (
        <Reports projects={scoped} open={open} name={name} query={query} />
      )}
      {name === 'Agents' && (
        <div className="flex wrap">
          {['All', 'Working', 'Review', 'Question', 'Idle'].map((s) => (
            <button key={s} onClick={() => set(s)} className={s === filter ? 'selected' : ''}>
              {s}
            </button>
          ))}
        </div>
      )}
      <h3>
        {inbox
          ? 'Needs attention'
          : past
            ? 'Settled threads'
            : name === 'Checkpoints'
              ? 'Checkpoints by agent'
              : 'Agents'}{' '}
        · {filtered.length}
      </h3>
      {!filtered.length && (
        <p>
          {inbox
            ? 'No other threads need attention.'
            : past
              ? 'No settled threads here.'
              : name === 'Questions'
                ? 'No other threads have questions.'
                : name === 'Marketing'
                  ? 'No active marketing threads in this project.'
                  : 'No matching agents.'}
        </p>
      )}
      <div className="stack">
        {filtered.slice(0, limit).map((a) => (
          <button
            key={a.id}
            onClick={() => open('Agent', { ...a, tab: name === 'Checkpoints' ? 'Checkpoints' : 'Work' })}
            className="row"
          >
            <Portrait a={a} />
            <div className="entry">
              <b>{a.name}</b>
              <p>
                {a.provider} · {names.get(a.project)}
              </p>
            </div>
            <span className={'state ' + (a.settled ? 'Idle' : a.status)}>
              {a.settled ? 'Settled' : a.status}
            </span>
          </button>
        ))}
      </div>
      {limit < filtered.length && <button onClick={() => more(limit + 40)}>Show more</button>}
    </>
  )
}
function Projects({ projects, data, demo, visit }) {
  const [query, search] = useState('')
  const error = !demo && data.error
  const found = projects.filter((p) =>
    [p.name, p.path].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <>
      <input
        autoFocus
        aria-label="Find a project"
        placeholder="Find a project or folder…"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <h3>
        City · {found.length} of {projects.length} projects
      </h3>
      {error && <p>{error}</p>}
      {!found.length && !error && <p>No matching projects.</p>}
      <div className="stack">
        {found.map((p) => (
          <button key={p.id} className="row project" onClick={() => visit(p.id)} title={p.path}>
            <Mark i={p.style} />
            <div className="entry">
              <b>{p.name}</b>
              <p>{p.path}</p>
            </div>
            <span className="dim">
              {p.agents.length} {p.agents.length === 1 ? 'desk' : 'desks'}
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
    </>
  )
}
export function Panel(ctx) {
  const { name, district, data, demo } = ctx
  if (name === 'HQ') return <HQ {...ctx} />
  if (name === 'Meeting') return <Meeting {...ctx} />
  if (
    ['Agent', 'Handbook', 'Team', 'Report'].includes(name) &&
    (!ctx.p || ctx.p.id !== ctx.payload?.project)
  )
    return <p>Project unavailable.</p>
  if (name === 'Handbook') return <Handbook {...ctx} />
  if (name === 'Team') return <Team {...ctx} />
  if (name === 'Report') return <Report {...ctx} />
  if (name === 'Projects') return <Projects {...ctx} />
  if (name === 'Districts') {
    const live = data.projects.filter((p) => !p.demo)
    return (
      <>
        <h3>City · {live.length} projects</h3>
        {data.error && <p>{data.error}</p>}
        <button className="row" onClick={() => district(false)}>
          <div className="entry">
            <b>T3 city</b>
            <p>All local projects and their threads</p>
          </div>
          {!demo && <Check />}
        </button>
        <button className="row" onClick={() => district(true)}>
          <div className="entry">
            <b>Demo city</b>
            <p>Sample projects and simulated agents</p>
          </div>
          {demo && <Check />}
        </button>
        <Connections {...ctx} />
        <h3>Provider outfits</h3>
        {Object.keys(uniforms).map((provider, i) => (
          <div className="flex" key={provider}>
            <Portrait a={{ provider, seed: i }} />
            {provider}
          </div>
        ))}
      </>
    )
  }
  if (name === 'Agent') return <Profile {...ctx} />
  return <Directory {...ctx} />
}
