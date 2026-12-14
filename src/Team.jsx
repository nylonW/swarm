import React, { useState } from 'react'
import { Book, UsersRound, Send } from './GameIcons'
import { Person, Text } from './Shared'
import { roster, lead } from './project'
export function Assignment({ p, a, open }) {
  const all = roster(p),
    parent = all.find((x) => x.id === a.parentId),
    children = all.filter((x) => x.parentId === a.id)
  return (
    <>
      <div className="card stack">
        <h3>
          {a.department} · {a.role}
        </h3>
        <p>{a.task}</p>
        <p>
          {a.source || 'T3'} · {a.id}
        </p>
        {a.usage != null && <p>{Number(a.usage).toLocaleString()} context tokens</p>}
        {a.result && <Text>{a.result}</Text>}
      </div>
      <div className="flex wrap">
        <button onClick={() => open('Team', { project: p.id })}>
          <UsersRound />
          Team
        </button>
        <button onClick={() => open('Handbook', { project: p.id })}>
          <Book />
          Handbook
        </button>
      </div>
      {parent && (
        <>
          <h3>Reports to</h3>
          <Person a={parent} open={open} />
        </>
      )}
      {!!children.length && (
        <>
          <h3>Direct reports · {children.length}</h3>
          {children.map((x) => (
            <Person key={x.id} a={x} open={open} caption={x.department + ' · ' + x.role} />
          ))}
        </>
      )}
      {a.handoff && (
        <>
          <h3>Previous assignments at this desk</h3>
          <p>
            This agent has a separate conversation. Swarm includes the last handoff below with your next
            instructions.
          </p>
          <div className="stack card">
            {Object.values(a.handoff)
              .filter(Boolean)
              .map((text, i) => (
                <p key={i}>{text}</p>
              ))}
          </div>
          {a.predecessors
            .map((id) => all.find((x) => x.id === id))
            .filter(Boolean)
            .map((x) => (
              <Person key={x.id} a={x} open={open} />
            ))}
        </>
      )}
    </>
  )
}
function Connect({ p, data, tell, fail }) {
  const { command, entry, skill } = data.integration
  const config = {
    command,
    args: [entry],
    env: { SWARM_PROJECT: p.id, SWARM_PORT: location.port },
    enabled: true,
  }
  const prompt =
    'Connect Swarm to this project only. Use t3_mcp_servers_read first and t3_mcp_server_update with name swarm, projectId ' +
    p.id +
    ' and server ' +
    JSON.stringify(config) +
    '. Preserve any different existing Swarm connection. Read ' +
    skill +
    ' for the reporting workflow. Verify swarm_office without sending any messages.'
  return (
    <details className="card">
      <summary>Connect an assistant</summary>
      <div className="stack">
        <p>Project ID</p>
        <p>{p.id}</p>
        <p>{p.path}</p>
        <p>Use this ID and port {location.port} for Claude Desktop.</p>
        {!p.demo && p.source !== 'standalone' && (
          <>
            <p>Paste this into a full-access T3 thread for this project.</p>
            <textarea aria-label="T3 setup prompt" readOnly value={prompt} />
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(prompt)
                  tell('Setup prompt copied')
                } catch {
                  fail('Select and copy the prompt above.')
                }
              }}
            >
              Copy T3 setup prompt
            </button>
          </>
        )}
        <p>Local MCP configuration</p>
        <textarea aria-label="MCP configuration" readOnly value={JSON.stringify(config, null, 2)} />
      </div>
    </details>
  )
}
export function Team({ p, open, payload, data, tell, fail }) {
  const [to, setTo] = useState(''),
    [body, write] = useState(''),
    [filter, setFilter] = useState(payload.department || 'All'),
    [limit, more] = useState(40)
  const target = to.trim().toLowerCase()
  const found = p.agents.filter((a) => a.handle === target || '@' + a.name.toLowerCase() === target)
  const recipient = target === '@manager' ? lead(p) : found.length === 1 ? found[0] : null
  const roster = p.agents
    .filter((a) => filter === 'All' || a.department === filter)
    .sort((a, b) => Number(b.manager) - Number(a.manager))
  const managers = p.agents.filter((a) => a.manager)
  return (
    <>
      <div className="flex wrap">
        <h3>{p.name}</h3>
        <div className="push" />
        <button onClick={() => open('Meeting', { project: p.id, department: payload.department })}>
          Call meeting
        </button>
      </div>
      {lead(p) ? (
        <Person a={lead(p)} open={open} caption="@manager · Project lead" />
      ) : (
        <p>No active manager recorded. Choose an individual thread.</p>
      )}
      <div className="card stack">
        <h3>Message a teammate</h3>
        <input
          aria-label="Recipient"
          list="handles"
          placeholder="@manager or @name"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
        <datalist id="handles">
          {p.agents.map((a) => (
            <option key={a.id} value={a.handle}>
              {a.name}
            </option>
          ))}
        </datalist>
        {to && (
          <p>
            {recipient
              ? recipient.name + ' · ' + recipient.provider
              : found.length > 1
                ? 'Several matches. Use the full handle.'
                : 'Choose an active project member.'}
          </p>
        )}
        <textarea
          placeholder="Ask for an update or steer the work…"
          value={body}
          onChange={(e) => write(e.target.value)}
        />
        <button
          disabled={!recipient || !!recipient.waiting || !!recipient.readonlyReason}
          className="primary"
          onClick={() => open('Agent', { ...recipient, draft: body })}
        >
          <Send />
          Review message
        </button>
        {recipient && (recipient.readonlyReason || recipient.waiting) && (
          <Person
            a={recipient}
            open={open}
            caption={recipient.readonlyReason || 'Open pending request'}
          />
        )}
      </div>
      <Connect {...{ p, data, tell, fail }} />
      <h3>Departments · {managers.length} managers</h3>
      <div className="flex wrap shortcuts">
        {['All', ...new Set(p.agents.map((a) => a.department))].map((d) => (
          <button key={d} className={filter === d ? 'selected' : ''} onClick={() => setFilter(d)}>
            {d}
          </button>
        ))}
      </div>
      {roster.slice(0, limit).map((a) => (
        <div key={a.id} className="stack">
          <Person a={a} open={open} caption={a.role + ' · ' + a.department} />
          <button
            className="handle"
            onClick={() => {
              setTo(a.handle)
              document.querySelector('[aria-label=Recipient]')?.focus()
            }}
          >
            {a.handle}
          </button>
        </div>
      ))}
      {roster.length > limit && <button onClick={() => more(limit + 40)}>Show more</button>}
    </>
  )
}
export function Connections({ api, refresh, fail, data }) {
  const [busy, set] = useState(false)
  async function toggle(source, enabled) {
    set(true)
    fail('')
    try {
      await api({ action: 'connections', source, enabled })
      await refresh()
    } catch (e) {
      fail(e.message)
    } finally {
      set(false)
    }
  }
  return (
    <div className="stack card">
      <h3>Standalone sessions</h3>
      <p>
        Import local session logs into the city. Work in a matching folder shares the same building.
        Sending feedback resumes an eligible session using its CLI.
      </p>
      {['codex', 'claude'].map((source) => (
        <label className="flex" key={source}>
          <input
            type="checkbox"
            disabled={busy}
            checked={data.connections.enabled.includes(source)}
            onChange={(e) => toggle(source, e.target.checked)}
          />
          {source === 'codex' ? 'Codex' : 'Claude Code'} ·{' '}
          {data.connections.detected[source] ? 'CLI detected' : 'history only'}
        </label>
      ))}
      {data.connections.issues.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
    </div>
  )
}
