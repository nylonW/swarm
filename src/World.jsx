import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawCity, lots } from './art/city'
import { drawRoom, stairs, roomHeight, deskY } from './art/office'
import { Sprite } from './Sprite'
import { DeskLife } from './DeskLife'
import { Sign, Mark } from './Marks'
import {
  ArrowLeft,
  Book,
  ChevronRight,
  Minus,
  Plus,
  Scan,
  History,
  UsersRound,
  FileCheck2,
  Megaphone,
} from './GameIcons'
const foot = (x, y) => ({ left: x / 6 + '%', top: y / 3.4 + '%' })
function Block({ projects, district, enter }) {
  const ref = useRef()
  const [visible, show] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => show(entry.isIntersecting), {
      rootMargin: '500px',
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const ids = projects.map((p) => p.id).join(',')
  useEffect(() => {
    if (visible) drawCity(ref.current, projects, district)
  }, [ids, district, visible])
  const pedestrians = visible ? projects.flatMap((p) => p.agents.slice(0, 2)) : []
  return (
    <div className={district ? 'block continuation' : 'block'}>
      <div className="scene">
        <canvas width="600" height="340" ref={ref} />
        {projects.map((p, i) => (
          <button
            key={p.id}
            style={foot(lots[i % 3], i < 3 ? 145 : 286)}
            className="building"
            data-project={p.id}
            aria-label={'Enter ' + p.name}
            title={'Enter ' + p.name}
            onClick={() => enter(p.id)}
          >
            <Sign p={p} i={p.style} />
          </button>
        ))}
        {[35, 159, 236, 362, 435, 559, 158, 368, 538].map(
          (x, i) =>
            pedestrians[i] && (
              <span
                key={i}
                className="pawn npc"
                style={{ ...foot(x, i < 6 ? 166 : 307), animationDelay: -i * 2.7 + 's' }}
              >
                <Sprite moving {...pedestrians[i]} />
              </span>
            ),
        )}
      </div>
    </div>
  )
}
export function City({ projects, last, error, open, enter, zoom, setZoom }) {
  const stage = useRef()
  useLayoutEffect(() => {
    const el = stage.current
    const target = Array.from(el.querySelectorAll('.building')).find((b) => b.dataset.project === last)
    if (target) target.scrollIntoView({ block: 'center', inline: 'center' })
    else el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [last, zoom])
  return (
    <main className="map">
      <div className="viewport" ref={stage}>
        {projects.length ? (
          <div className="city-grid" style={{ '--zoom': zoom / 100 }}>
            {Array.from({ length: Math.ceil(projects.length / 6) }, (_, i) => (
              <Block key={i} district={i} projects={projects.slice(i * 6, i * 6 + 6)} enter={enter} />
            ))}
          </div>
        ) : (
          <div className="empty-status stack">
            <p>{error || 'No projects in T3 Code yet.'}</p>
            <button className="secondary" onClick={() => open('Districts')}>
              City settings
            </button>
          </div>
        )}
      </div>
      {projects.length > 0 && (
        <>
          <div className="zoom cluster">
            <button disabled={zoom <= 100} aria-label="Zoom out" onClick={() => setZoom(zoom - 10)}>
              <Minus />
            </button>
            <button onClick={() => setZoom(100)}>{zoom}%</button>
            <button disabled={zoom >= 180} aria-label="Zoom in" onClick={() => setZoom(zoom + 10)}>
              <Plus />
            </button>
            <button
              aria-label="Center city"
              onClick={() => {
                setZoom(100)
                const el = stage.current
                el.scrollTo({ top: 0, left: (el.scrollWidth - el.clientWidth) / 2 })
              }}
            >
              <Scan />
            </button>
          </div>
        </>
      )}
    </main>
  )
}
function Room({ p, slots, index, open, marketing, archive, tall, department }) {
  const ref = useRef(),
    [show, set] = useState(false)
  useEffect(() => {
    const obs = new IntersectionObserver(([entry]) => set(entry.isIntersecting), { rootMargin: '200px' })
    obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])
  const h = roomHeight(tall)
  useEffect(() => {
    if (!show) return
    drawRoom(ref.current, p.id + (department || 'studio') + index, slots, marketing)
  }, [show, p.id, index, marketing, department, h, slots.map((a) => a?.id + a?.status).join()])
  const title = archive
    ? 'Settled · ' + (index + 1)
    : marketing
      ? 'Marketing office'
      : (department || 'Studio') + (index ? ' ' + (index + 1) : '')
  const visit = () => open(marketing ? 'Marketing' : 'Team', { project: p.id, department })
  return (
    <section className="room" aria-label={title}>
      <div className="floor">
        <canvas width="180" height={h} ref={ref} />
        {!archive ? (
          <button className="beam" onClick={visit}>
            {title}
            <ChevronRight />
          </button>
        ) : (
          <span className="beam">{title}</span>
        )}
        {show &&
          slots.map((a, j) => {
            const place = {
              left: j % 2 ? '73.33%' : '26.67%',
              top: (deskY(j) * 100) / h + '%',
            }
            return a ? (
              <button
                key={a.id}
                onClick={() => open('Agent', a)}
                className={a.settled ? 'desk settled' : 'desk'}
                style={place}
                title={[a.name, a.provider, a.status, a.task].filter(Boolean).join(' · ')}
              >
                <DeskLife key={a.seed} id={a.id} seed={a.seed} provider={a.provider} status={a.status} />
                {a.status === 'Working' && (
                  <span
                    aria-hidden="true"
                    className="cursor"
                    style={{ '--phase': -(a.seed % 960) + 'ms' }}
                  />
                )}
                {(a.status === 'Question' || a.pending > 0) && (
                  <span className="bubble Question">{a.status === 'Question' ? '?' : '!'}</span>
                )}
                <span className="nametag">
                  <i className={a.status} />
                  <b>{a.name}</b>
                </span>
              </button>
            ) : null
          })}
      </div>
    </section>
  )
}
function Stairwell({ floor, count, tall, go }) {
  const ref = useRef()
  useEffect(() => stairs(ref.current, floor), [floor, tall])
  const targets = [floor + 1, floor - 1].filter((n) => n > 0 && n <= count)
  return (
    <div className="stairs">
      <canvas ref={ref} width={108} height={roomHeight(tall)} />
      <b className="floor-number">F{floor}</b>
      {targets.map((target) => (
        <button key={target} aria-label={'Go to floor ' + target} onClick={() => go(count - target)}>
          <span>
            {target > floor ? '↑' : '↓'} F{target}
          </span>
        </button>
      ))}
    </div>
  )
}
export function Office({ p, leave, open }) {
  const [width, resize] = useState(window.innerWidth),
    [query, search] = useState(''),
    [past, includePast] = useState(!p.agents.length)
  const floors = useRef([])
  useEffect(() => {
    const check = () => resize(window.innerWidth)
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  const roster = past ? [...p.agents, ...(p.past || [])] : p.agents
  const visible = roster.filter((a) =>
    [a.name, a.handle, a.department, a.role, a.provider, a.model, a.status]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  )
  // Keep the live roster first. Split the final floor into short rooms when
  // a single row of desks can cover its entire remaining team.
  const rooms = new Map()
  for (const a of visible) {
    const department = a.settled ? 'Settled' : a.marketing ? 'Marketing' : a.department || 'General'
    if (!rooms.has(department))
      rooms.set(department, { department, archive: !!a.settled, marketing: !!a.marketing, list: [] })
    rooms.get(department).list.push(a)
  }
  const groups = [...rooms.values()].sort(
    (a, b) =>
      Number(a.archive) - Number(b.archive) ||
      Number(b.department === 'Leadership') - Number(a.department === 'Leadership'),
  )
  const available = (Math.min(width, 1650) - 20) / 290
  const columns = Math.max(1, Math.floor(available))
  const minRooms = groups.reduce((n, g) => n + Math.ceil(g.list.length / 4), 0)
  const cols = minRooms > columns ? Math.max(1, Math.floor(available - 0.47)) : columns
  const levels = []
  if (!roster.length) levels.push([{ slots: [null, null], index: 0 }])
  while (groups.some((g) => g.list.length)) {
    const short = groups.reduce((n, g) => n + Math.ceil(g.list.length / 2), 0) <= cols
    const row = []
    for (const group of groups) {
      const { list, archive, marketing, department } = group
      while (list.length && row.length < cols) {
        const index = group.next || 0
        row.push({ slots: list.splice(0, short ? 2 : 4), index, archive, marketing, department })
        group.next = index + 1
      }
    }
    levels.push(row)
  }
  const span = levels.length === 1 ? levels[0].length : cols
  function go(index) {
    const target = floors.current[index]
    target.focus({ preventScroll: true })
    target.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  return (
    <main className="office">
      <div className="tools">
        <button onClick={leave}>
          <ArrowLeft />
          City
        </button>
        <span className="line" />
        <Mark i={p.style} />
        <h2>{p.name}</h2>
        <span className="dim">
          <UsersRound />
          {p.agents.length}
        </span>
        <div className="push" />
        <input
          className="findDesk"
          type="search"
          placeholder="Find a desk…"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <button
          aria-label="Team"
          title="Team and messages"
          onClick={() => open('Team', { project: p.id })}
        >
          <UsersRound />
          <span>Team</span>
        </button>
        <button
          aria-label="Handbook"
          title="Project handbook"
          onClick={() => open('Handbook', { project: p.id })}
        >
          <Book />
          <span>Handbook</span>
        </button>
        <button
          title="Marketing office"
          aria-label="Marketing office"
          onClick={() => open('Marketing', { project: p.id })}
        >
          <Megaphone />
          <span>Marketing</span>
        </button>
        <button
          title="Project checkpoints"
          aria-label="Project checkpoints"
          onClick={() => open('Checkpoints', { project: p.id })}
        >
          <FileCheck2 />
          <span>Checkpoints</span>
        </button>
        {!!p.past?.length && (
          <button
            title="Show settled threads as read-only desks"
            aria-label="Show settled desks"
            aria-pressed={past}
            className={past ? 'selected' : ''}
            onClick={() => includePast(!past)}
          >
            <History />
            <span>Settled</span> {p.past.length}
          </button>
        )}
      </div>
      {!roster.length && (
        <div className="empty-status stack">
          <h2>No open T3 threads</h2>
          <p>{p.path}</p>
          <button className="secondary" onClick={() => open('Past work', { project: p.id })}>
            Past work · {p.past?.length || 0}
          </button>
        </div>
      )}
      {query && !visible.length && (
        <p style={{ textAlign: 'center', paddingTop: 20 }}>No desks match “{query}”.</p>
      )}
      <div className={levels.length > 1 ? 'tower stacked' : 'tower'} style={{ '--columns': span }}>
        {levels.map((row, i) => {
          const tall = row.some((r) => r.slots.length > 2)
          return (
            <div
              key={i}
              className="level"
              role="group"
              tabIndex={-1}
              aria-label={'Floor ' + (levels.length - i)}
              ref={(el) => {
                floors.current[i] = el
              }}
            >
              {levels.length > 1 && (
                <Stairwell floor={levels.length - i} count={levels.length} tall={tall} go={go} />
              )}
              {row.map((room, j) => (
                <Room
                  key={j}
                  {...{
                    ...room,
                    slots: room.slots.length % 2 ? [...room.slots, null] : room.slots,
                    tall,
                    p,
                    open,
                  }}
                />
              ))}
              {row.length < span && (
                <div className="terrace" style={{ gridColumn: 'span ' + (span - row.length) }} />
              )}
            </div>
          )
        })}
      </div>
    </main>
  )
}
