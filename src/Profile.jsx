import React, { useState, useEffect } from 'react'
import { Check, ChevronRight, Send, Megaphone } from './GameIcons'
import { Text, Portrait } from './Shared'
import { uniforms } from './Sprite'
import { Deliverables } from './Marketing'
import { Reports, Feedback } from './Reports'
import { Assignment } from './Team'
import { date as formatTime, roster } from './project'
import { useThread } from './thread'
const date = (value) => formatTime(value, 'medium')
function Snapshots({ items }) {
  return (
    <>
      {!items.length && <p>No T3 snapshots recorded yet.</p>}
      {items.map((c, i) => (
        <div className="card stack" key={i}>
          <b>
            {c.status} · {date(c.time)}
          </b>
          {c.files.map((f, k) => (
            <p key={k}>
              {typeof f === 'string' ? f : f.path || f.filePath || f.name || 'File change'}{' '}
              {f?.additions != null && ' +' + f.additions + ' −' + (f.deletions || 0)}
            </p>
          ))}
        </div>
      ))}
    </>
  )
}
export function Profile({ p, open, payload, api, refresh, demo, tell, fail }) {
  const a = p?.agents.find((a) => a.id === payload.id) || p?.past?.find((a) => a.id === payload.id)
  const [history, load] = useState(),
    [mode, set] = useState(payload.tab || 'Work'),
    [message, write] = useState(payload.draft || ''),
    [options, choose] = useState(['Research first', 'Show multiple approaches']),
    [replacing, swap] = useState(false)
  useEffect(() => {
    let current = true
    const update = () =>
      api({ project: a.project, id: a.id, action: 'history' })
        .then((h) => {
          if (current) load(h)
        })
        .catch((e) => {
          if (current) fail(e.message)
        })
    if (a) update()
    const timer = a?.status === 'Working' ? setInterval(update, 4500) : null
    return () => {
      clearInterval(timer)
      current = false
    }
  }, [a?.id, a?.updated, a?.status, a?.events?.length, a?.requestId])
  useEffect(
    () => write(payload.draft && a?.requestId === payload.requestId ? payload.draft : ''),
    [a?.requestId],
  )
  const {
    messages,
    busy,
    send: dispatch,
  } = useThread({
    id: payload.id,
    api,
    history,
    fail,
    delivered(action) {
      refresh()
      if (action === 'redirect') {
        swap(true)
        setTimeout(() => swap(false), 1400)
      }
      write('')
      set('Work')
      tell(
        {
          answer: 'Answer sent',
          yell: 'Correction sent',
          finish: 'Checkpoint accepted',
          redirect: 'Direction changed · thread retained',
        }[action] || (demo ? 'Demo updated' : 'Message submitted'),
      )
    },
  })
  if (!a) return <p>Agent unavailable.</p>
  function send(action) {
    const text =
      action === 'approve'
        ? 'Approve & continue'
        : action === 'finish'
          ? 'Accept as final'
          : message + (action === 'redirect' ? '\n' + options.join('. ') : '')
    dispatch(text, { project: a.project, action, requestId: a.requestId, run: a.run })
  }
  const checkpoints = history?.checkpoints || [],
    current = messages.find((m) => m.role === 'assistant')
  const question = a.status === 'Question'
  const pendingApproval = a.waiting && a.waiting !== 'user_input'
  const nativeQuestion = a.waiting === 'user_input'
  const questions = history?.requestId === a.requestId ? history?.questions || [] : []
  const steps = history?.planRun === a.run ? history?.steps || [] : []
  const reviewButtons = !a.readonlyReason && a.status === 'Review' && (
    <div className="flex wrap">
      <button className="primary" disabled={busy} onClick={() => send('approve')}>
        <Check />
        Approve & continue
      </button>
      <button className="secondary" disabled={busy} onClick={() => send('finish')}>
        Accept as final
      </button>
    </div>
  )
  return (
    <>
      <div className="flex identity">
        <div className={'big ' + (replacing ? 'replace' : '')}>
          <Portrait a={a} />
        </div>
        <div className="entry">
          <h3 title={a.name}>{a.name}</h3>
          <p>
            {p.name} · {a.settled ? 'Settled ' + date(a.settled) : a.role}
          </p>
          <p style={{ color: uniforms[a.provider]?.[0] }}>
            {a.provider} {a.model}
          </p>
        </div>
        <span className={'state ' + a.status}>{a.status}</span>
      </div>
      {busy && <p role="status">Sending…</p>}
      {a.progress != null && (
        <div className="stack">
          <p>
            {a.task} · {a.progress}%
          </p>
          <progress value={a.progress} max={100} />
        </div>
      )}
      <div className="flex wrap">
        {a.link && (
          <a href={a.link} target="_blank" rel="noreferrer">
            Open in T3 ↗
          </a>
        )}
      </div>
      <div className="flex wrap">
        {['Work', 'History', 'Checkpoints', 'Team'].map((t) => (
          <button key={t} className={mode === t ? 'selected' : ''} onClick={() => set(t)}>
            {t}
          </button>
        ))}
      </div>
      {a.readonlyReason && (
        <div className="card stack">
          <p>{a.readonlyReason}</p>
          {p.agents.some((x) => x.id === a.parentId) && (
            <button
              onClick={() =>
                open('Agent', {
                  ...p.agents.find((x) => x.id === a.parentId),
                  draft: 'Regarding ' + a.name + ' (' + a.task.slice(0, 160) + '), ',
                })
              }
            >
              Message manager
            </button>
          )}
        </div>
      )}
      {a.handoff && mode === 'Work' && (
        <button onClick={() => set('Team')}>View handoff from {a.handoff.name}</button>
      )}
      {mode !== 'Redirect' && mode !== 'Team' && (
        <Reports projects={[p]} open={open} agent={a} name={mode} />
      )}
      {mode === 'Work' && a.manager && <Reports projects={[p]} manager={a} name="HQ" open={open} />}
      {mode === 'Team' ? (
        <Assignment a={a} p={p} open={open} />
      ) : mode === 'Redirect' && !a.settled && !a.waiting && !a.readonlyReason ? (
        <div className="stack card">
          <h3>Fire & redirect</h3>
          <p>
            This replaces the avatar and sends corrective feedback to the same agent. All prior context
            stays. A busy T3 thread receives it next turn.
          </p>
          {[
            'Research first',
            'Ask clarifying questions',
            'Show multiple approaches',
            'Stop and wait for approval',
          ].map((v) => (
            <div key={v} className="flex">
              <input
                type="checkbox"
                id={v}
                checked={options.includes(v)}
                onChange={() =>
                  choose(options.includes(v) ? options.filter((n) => n !== v) : [...options, v])
                }
              />
              <label htmlFor={v}>{v}</label>
            </div>
          ))}
          <textarea
            value={message}
            onChange={(e) => write(e.target.value)}
            placeholder="What went wrong? What should change?"
          />
          <button className="danger" disabled={busy || !message.trim()} onClick={() => send('redirect')}>
            Replace avatar & redirect
          </button>
        </div>
      ) : mode === 'History' ? (
        <>
          {a.events?.map((e) => (
            <div className="card" key={e.time}>
              <p>Direction · {date(e.time)}</p>
              <Text>{e.text}</Text>
            </div>
          ))}
          {messages.map((m, i) => (
            <div className={'card stack chat-' + m.role} key={i}>
              <p>
                {m.role === 'assistant' ? a.name : 'You'} · {date(m.time)}
              </p>
              <Text>{m.text}</Text>
            </div>
          ))}
        </>
      ) : mode === 'Checkpoints' ? (
        <>
          {current && a.status === 'Review' && (
            <div className="card">
              <h3>Awaiting approval</h3>
              <Text>{current.text}</Text>
            </div>
          )}
          {reviewButtons}
          <Snapshots items={checkpoints} />
        </>
      ) : (
        <>
          <div className="card stack">
            <h3>
              {a.status === 'Question'
                ? 'Raised hand'
                : a.status === 'Review'
                  ? 'Checkpoint ready'
                  : 'Latest update'}
            </h3>
            {pendingApproval ? (
              <p>Open T3 Code to handle this approval.</p>
            ) : nativeQuestion ? (
              <>
                {!questions.length && <p>Loading the T3 question…</p>}
                {questions.map((q) => (
                  <div className="stack" key={q.id}>
                    <b>{q.question}</b>
                    {q.options?.map((opt) => (
                      <button
                        key={opt.label}
                        className="row"
                        onClick={() =>
                          write(
                            questions.length === 1
                              ? opt.label
                              : message + (message ? '\n' : '') + q.question + ' ' + opt.label,
                          )
                        }
                      >
                        <div>
                          <b>{opt.label}</b>
                          <p>{opt.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                ))}
              </>
            ) : (
              <Text>
                {current?.text ||
                  a.reportProgress ||
                  a.result ||
                  a.task ||
                  'Waiting for the first update…'}
              </Text>
            )}
          </div>
          {a.manager && (
            <button className="row" onClick={() => set('Team')}>
              View direct reports · {roster(p).filter((x) => x.parentId === a.id).length}
              <ChevronRight />
            </button>
          )}
          {reviewButtons}
          {a.marketing && (
            <Deliverables messages={history?.messages} name={p.name} fail={fail} tell={tell} />
          )}
          {steps.length > 0 && (
            <div className="card stack">
              <h3>Current plan</h3>
              {steps.map((step, i) => (
                <p key={i}>
                  {step.status === 'completed' ? '✓ ' : step.status === 'in_progress' ? '→ ' : '○ '}
                  {step.text}
                </p>
              ))}
            </div>
          )}
          {!a.settled && !a.readonlyReason && !pendingApproval && (
            <>
              {!nativeQuestion && <Feedback write={write} />}
              <textarea
                placeholder={
                  question ? 'Answer the agent…' : 'Steer this agent or correct its approach…'
                }
                value={message}
                onChange={(e) => write(e.target.value)}
              />
              <div className="flex wrap">
                <button
                  className="primary"
                  disabled={busy || !message.trim() || (nativeQuestion && !questions.length)}
                  onClick={() => send(question ? 'answer' : 'message')}
                >
                  <Send />
                  {question ? 'Answer' : 'Steer'}
                </button>
                {!nativeQuestion && (
                  <>
                    <button
                      className="secondary"
                      title="Send an urgent correction"
                      disabled={busy || !message.trim()}
                      onClick={() => send('yell')}
                    >
                      <Megaphone />
                      Yell
                    </button>
                    <div className="push" />
                    <button className="danger" onClick={() => set('Redirect')}>
                      Fire & redirect
                    </button>
                  </>
                )}
              </div>
              {!question && (a.handoff || p.knowledge.pages.some((page) => page.pinned)) && (
                <p>Includes the pinned brief and any previous desk handoff.</p>
              )}
              {a.status === 'Working' && !demo && a.source === 't3' && (
                <p>T3 delivers feedback to a busy thread on its next turn.</p>
              )}
            </>
          )}
        </>
      )}
    </>
  )
}
