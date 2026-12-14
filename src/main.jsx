import { attentionCount } from './project'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Building2,
  Crown,
  UsersRound,
  FileCheck2,
  Hand,
  History,
  Bell,
  Search,
  ChevronDown,
  Folders,
  Map,
  MousePointer2,
  Settings,
  Megaphone,
  Check,
} from './GameIcons'
import '@fontsource-variable/inter'
import '@fontsource-variable/pixelify-sans'
import '@fontsource-variable/space-grotesk'
import { City, Office } from './World'
import { Panel } from './Panel'
import { Sheet } from './Sheet'
import '@fontsource/silkscreen/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-ext-400.css'
import './styles.css'
import './scene.css'
import './game.css'
import './management.css'
const tabs = [
  ['City', Building2],
  ['HQ', Crown],
  ['Projects', Folders],
  ['Agents', UsersRound],
  ['Checkpoints', FileCheck2],
  ['Questions', Hand],
  ['Past work', History],
]
async function fetchJSON(url, options) {
  const r = await fetch(url, options)
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Request failed')
  return data
}
export const api = (b) =>
  fetchJSON('/api/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(b),
  })
function App() {
  const [data, setData] = useState(),
    [demo, mode] = useState(false),
    [office, enter] = useState(''),
    [last, remember] = useState(''),
    [panel, setPanel] = useState(''),
    [payload, setPayload] = useState(),
    [zoom, setZoom] = useState(100),
    [toast, tell] = useState(''),
    [error, fail] = useState(''),
    [offline, down] = useState(false)
  const next = useRef(0)
  async function refresh() {
    const n = ++next.current
    try {
      const d = await fetchJSON('/api/state')
      if (n === next.current) {
        setData(d)
        down(false)
      }
      return d
    } catch (e) {
      down(true)
    }
  }
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 4500)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => tell(''), 3600)
      return () => clearTimeout(id)
    }
  }, [toast])
  function open(name = '', item) {
    fail('')
    setPayload(item)
    setPanel(name)
  }
  function district(isDemo) {
    mode(isDemo)
    remember('')
    enter('')
    open()
  }
  const projects = (data?.projects || [])
    .filter((p) => !!p.demo === demo)
    .map((p, i) => ({ ...p, style: i % 6 }))
  const agents = projects.flatMap((p) => p.agents)
  const view = projects.find((p) => p.id === office)
  const p = projects.find((p) => p.id === payload?.project) || view
  const count = (s) => agents.filter((a) => a.status === s).length
  const attention = projects.reduce((n, project) => n + attentionCount(project), 0)
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') {
        if (!panel) enter('')
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open('Search')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [panel, office])
  function visit(id) {
    if (id) {
      mode(!!data.projects.find((p) => p.id === id)?.demo)
      remember(id)
    }
    setPanel('')
    enter(id)
  }
  if (!data)
    return (
      <div className="loading">
        {offline ? 'Waiting for the local Swarm server…' : 'Building your city…'}
      </div>
    )
  const context = {
    open,
    p,
    view,
    projects,
    agents,
    refresh,
    api,
    demo,
    visit,
    district,
    tell,
    fail,
    data,
    payload,
  }
  return (
    <div className="app">
      <header>
        <button className="brand" onClick={() => visit('')}>
          <img src="/bee.svg" />
          Swarm
        </button>
        <span className="line" />
        <nav>
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              aria-label={name}
              className={(!panel && name === 'City') || panel === name ? 'active' : ''}
              onClick={() => (name === 'City' ? visit('') : open(name))}
            >
              <Icon />
              {name}
              {name === 'Projects' && <span className="project-count">{projects.length}</span>}
            </button>
          ))}
        </nav>
        <div className="push" />
        <button
          className="icon"
          aria-label="Search"
          title="Search (Ctrl K)"
          onClick={() => open('Search')}
        >
          <Search />
        </button>
        <button className="primary" aria-label="Inbox" onClick={() => open('Inbox')}>
          <Bell /> Inbox{attention > 0 ? ' · ' + attention : ''}
        </button>
        <button
          className="icon district-settings"
          aria-label="City settings"
          onClick={() => open('Districts')}
        >
          <Settings />
        </button>
      </header>
      {view ? (
        <Office key={office} p={view} open={open} leave={() => visit('')} />
      ) : (
        <City
          key={String(demo)}
          projects={projects}
          last={last}
          error={data.error}
          open={open}
          enter={visit}
          zoom={zoom}
          setZoom={setZoom}
        />
      )}
      <footer>
        <button className="location" onClick={() => open('Districts')}>
          <Map />
          {demo ? 'Demo city' : 'T3 city'}
          <ChevronDown />
        </button>
        <span className="line" />
        {['Working', 'Review', 'Question', 'Idle'].map((s) => (
          <button key={s} onClick={() => open('Agents', { filter: s })} className={'stat ' + s}>
            <i className={s} />
            {count(s)}{' '}
            <span>{{ Review: 'in review', Question: 'raised hands' }[s] || s.toLowerCase()}</span>
          </button>
        ))}
        <div className="push" />
        <div className="hint">
          <MousePointer2 />{' '}
          {view
            ? 'Select a desk'
            : projects.length > 6
              ? 'Scroll for more buildings · Click to enter'
              : 'Click a building to enter'}
        </div>
        <span className="line" />
        <button
          className="connection"
          title={demo ? 'Simulated projects' : data.error || 'T3 project districts'}
          onClick={() => open('Districts')}
        >
          <i className={offline || (!demo && data.error) ? 'Failed' : 'Working'} />{' '}
          {demo ? 'Demo' : 'T3 Code'} {offline || (!demo && data.error) ? 'offline' : ''}
        </button>
      </footer>
      {panel && (
        <Sheet
          key={panel}
          title={panel === 'Agent' ? 'Agent profile' : panel === 'Districts' ? 'City settings' : panel}
          icon={
            tabs.find(([name]) => name === panel)?.[1] ||
            { Search, Inbox: Bell, Agent: UsersRound, Districts: Settings, Marketing: Megaphone }[panel]
          }
          close={() => open()}
          demo={demo && panel !== 'Districts'}
        >
          {error && <div className="error">{error}</div>}
          <div
            className="content"
            key={[panel, payload?.id, payload?.project, payload?.department].join('/')}
          >
            <Panel name={panel} {...context} />
          </div>
        </Sheet>
      )}
      {toast && (
        <div className="toast">
          <Check />
          {toast}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
