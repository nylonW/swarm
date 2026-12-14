import React, { useEffect, useMemo, useState } from 'react'
import { Text } from './Shared'
import { date } from './project'
import { Check, FileCheck2, Folders, History, Plus, UsersRound } from './GameIcons.jsx'
import './handbook.css'

const templates = [
  {
    title: 'Project direction',
    pinned: true,
    body: '## Goal\n\n\n## Who this serves\n\n\n## Constraints\n\n\n## What good looks like\n\n',
  },
  {
    title: 'Services',
    body: '## Environments\n\n\n## Analytics\n\n\n## Containers\n\n\n## How to verify a release\n\n',
  },
  {
    title: 'Decision log',
    body: '## Decision\n\n\n## Why\n\n\n## Alternatives considered\n\n\n## Next review\n\n',
  },
]
const stamp = (value) => date(value, 'medium')

function tree(pages, exclude) {
  const groups = new Map()
  for (const page of pages) {
    if (page.id === exclude) continue
    if (!groups.has(page.parentId)) groups.set(page.parentId, [])
    groups.get(page.parentId).push(page)
  }
  function visit(parent = null, level = 0) {
    return (groups.get(parent) || []).flatMap((page) => [
      { ...page, level },
      ...visit(page.id, level + 1),
    ])
  }
  return visit()
}

function Editor({ draft, pages, save, cancel, busy }) {
  const [page, set] = useState(draft)
  const [preview, show] = useState(false)
  const update = (key, value) => set({ ...page, [key]: value })
  const changed = page.id && pages.find((item) => item.id === page.id)?.version !== page.version
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault()
        if (!changed) save(page)
      }}
    >
      <h2>{page.id ? 'Edit page' : 'New page'}</h2>
      {!page.id && !page.title && !page.body && (
        <details>
          <summary>Start with a template</summary>
          {templates.map((item) => (
            <button
              type="button"
              className="row"
              key={item.title}
              onClick={() => set({ ...page, ...item })}
            >
              <FileCheck2 />
              {item.title}
            </button>
          ))}
        </details>
      )}
      <label>
        Title
        <input
          required
          autoFocus
          value={page.title}
          maxLength="160"
          onChange={(e) => update('title', e.target.value)}
          placeholder="Page title"
        />
      </label>
      <label>
        Parent page
        <select value={page.parentId || ''} onChange={(e) => update('parentId', e.target.value || null)}>
          <option value="">Handbook</option>
          {tree(pages, page.id).map((item) => (
            <option key={item.id} value={item.id}>
              {'– '.repeat(item.level)}
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <label className="book-pin">
        <input
          type="checkbox"
          checked={!!page.pinned}
          onChange={(e) => update('pinned', e.target.checked)}
        />
        Pin as project direction
      </label>
      <p className="sub">
        Swarm adds up to 4,000 characters from pinned pages to your instructions, newest first. Keep
        passwords and tokens out.
      </p>
      <div className="flex">
        <button type="button" className={!preview ? 'selected' : ''} onClick={() => show(false)}>
          Markdown
        </button>
        <button type="button" className={preview ? 'selected' : ''} onClick={() => show(true)}>
          Preview
        </button>
      </div>
      {preview ? (
        <div className="card">
          <Text>{page.body || 'Nothing to preview yet.'}</Text>
        </div>
      ) : (
        <textarea
          required
          value={page.body}
          aria-label="Page content"
          maxLength="64000"
          rows="12"
          placeholder="Write the goals, constraints and next steps…"
          onChange={(e) => update('body', e.target.value)}
        />
      )}
      {changed && (
        <p role="alert">
          This page changed while you were writing. Copy your edits before reloading the latest version.
        </p>
      )}
      <div className="flex">
        <button
          className="primary"
          disabled={busy || changed || !page.title.trim() || !page.body.trim()}
        >
          <Check />
          Save page
        </button>
        <button type="button" onClick={cancel} disabled={busy}>
          {changed ? 'Reload' : 'Cancel'}
        </button>
      </div>
    </form>
  )
}

function Page({ page, pages, projects, select, edit, mutate, busy, history, latest }) {
  const [toProject, to] = useState('')
  const parent = pages.find((item) => item.id === page.parentId)
  const archived = page.version !== latest
  return (
    <>
      {parent && (
        <button className="row" onClick={() => select({ pageId: parent.id })}>
          <Folders />
          {parent.title}
        </button>
      )}
      <div>
        <div className="book-label">
          {archived ? 'Earlier version' : page.pinned ? '★ Project direction' : 'Handbook'}
        </div>
        <h2>{page.title}</h2>
        <p className="sub">
          v{page.version} · {page.author} · {stamp(page.time)}
        </p>
      </div>
      {archived ? (
        <div className="flex wrap">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              mutate(
                { op: 'restore', pageId: page.id, version: latest, fromVersion: page.version },
                'Version restored',
              )
            }
          >
            Restore v{page.version}
          </button>
          <button onClick={() => select({ pageId: page.id })}>Back to latest</button>
        </div>
      ) : (
        <div className="flex wrap">
          <button className="primary" onClick={() => edit(page)}>
            Edit
          </button>
          <button onClick={() => edit({ title: '', body: '', parentId: page.id })}>
            <Plus />
            Subpage
          </button>
        </div>
      )}
      <div className="card">
        <Text>{page.body}</Text>
      </div>
      <details>
        <summary>
          <History /> Version history ({history.length})
        </summary>
        {history.map((item) => (
          <button
            key={item.version}
            className="row"
            disabled={item.version === page.version}
            onClick={() =>
              select({ pageId: page.id, version: item.version === latest ? undefined : item.version })
            }
          >
            <span className="entry">
              <b>
                v{item.version} · {item.change} · {item.author}
              </b>
              <span className="sub">{stamp(item.time)}</span>
            </span>
          </button>
        ))}
      </details>
      {!archived && projects.length > 0 && (
        <details>
          <summary>
            <Folders /> Copy to another project
          </summary>
          <div className="stack">
            <p>
              Only this page will be copied. The new page will be unpinned and edits will stay separate.
            </p>
            <select
              value={toProject}
              aria-label="Destination project"
              onChange={(e) => to(e.target.value)}
            >
              <option value="">Choose a project…</option>
              {projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <button
              disabled={busy || !toProject}
              onClick={() =>
                mutate({ op: 'copy', pageId: page.id, version: page.version, toProject }, 'Page copied')
              }
            >
              Copy page
            </button>
          </div>
        </details>
      )}
    </>
  )
}

function Proposal({ proposal, current, busy, mutate }) {
  const stale = current && current.version !== proposal.version
  const review = (accept) =>
    mutate(
      { op: 'review', proposalId: proposal.id, accept },
      accept ? 'Proposal accepted' : 'Proposal rejected',
    )
  return (
    <>
      <div>
        <div className="book-label">Proposed by {proposal.author}</div>
        <h2>{proposal.title}</h2>
        <p className="sub">
          {stamp(proposal.time)} · {current ? 'Based on v' + proposal.version : 'New page'}
        </p>
      </div>
      {current && (
        <details>
          <summary>
            Compare with {current.title} · v{current.version}
          </summary>
          <div className="card">
            <Text>{current.body}</Text>
          </div>
        </details>
      )}
      <div className="card">
        <Text>{proposal.body}</Text>
      </div>
      {stale && (
        <p role="alert">
          The original has changed. Ask {proposal.author} to revise the proposal using the latest
          version.
        </p>
      )}
      {current?.pinned && <p>This changes the pinned direction for the whole project.</p>}
      {proposal.status === 'pending' ? (
        <div className="flex">
          <button className="primary" disabled={busy || stale} onClick={() => review(true)}>
            <Check />
            Accept
          </button>
          <button disabled={busy} onClick={() => review(false)}>
            Reject
          </button>
        </div>
      ) : (
        <p>Proposal {proposal.status}.</p>
      )}
    </>
  )
}

export function Handbook(props) {
  if (!props.p) return <p>Open a project to view its handbook.</p>
  return <Book key={props.p.id} {...props} />
}
function Book({ p, projects, api, tell, fail, refresh, payload }) {
  const { pages, proposals } = p.knowledge
  const [view, select] = useState({ proposalId: payload?.proposalId, pageId: payload?.pageId })
  const [draft, edit] = useState(null)
  const [query, search] = useState('')
  const [matches, results] = useState([])
  const [busy, lock] = useState(false)
  const [data, show] = useState(null)
  const request = useMemo(
    () => (input) => api({ action: 'knowledge', project: p.id, ...input }),
    [api, p.id],
  )
  const incoming = proposals.filter((item) => item.status === 'pending')
  const { proposalId, version, brief } = view
  const proposal = proposals.find((item) => item.id === proposalId)
  const pageId = brief ? null : proposalId ? proposal?.pageId : (view.pageId ?? pages[0]?.id)
  const latest = pages.find((item) => item.id === pageId)?.version
  const needle = query.trim()
  const generation = pages.map((item) => item.id + ':' + item.version).join('|')
  useEffect(() => {
    if (!needle) return
    let cancelled = false
    results([])
    const timer = setTimeout(
      () =>
        request({ op: 'search', query: needle })
          .then((items) => {
            if (!cancelled) results(items)
          })
          .catch((e) => {
            if (!cancelled) fail(e.message)
          }),
      160,
    )
    return () => {
      clearTimeout(timer)
      cancelled = true
    }
  }, [needle, generation, request, fail])
  useEffect(() => {
    let cancelled = false
    show(null)
    fail('')
    async function load() {
      if (brief) return api({ action: 'brief', project: p.id })
      if (proposalId) {
        const proposal = await request({ op: 'proposal', proposalId })
        const current = proposal.pageId ? await request({ op: 'read', pageId: proposal.pageId }) : null
        return { proposal, current }
      }
      if (!pageId) return {}
      const [page, history] = await Promise.all([
        request({ op: 'read', pageId, version }),
        request({ op: 'history', pageId }),
      ])
      return { page, history }
    }
    load()
      .then((result) => {
        if (!cancelled) show(result)
      })
      .catch((e) => {
        if (!cancelled) {
          show({})
          fail(e.message)
        }
      })
    return () => {
      cancelled = true
    }
  }, [
    pageId,
    latest,
    version,
    proposalId,
    proposal?.status,
    request,
    fail,
    api,
    p.id,
    brief,
    brief && generation,
  ])
  async function mutate(input, message) {
    lock(true)
    fail('')
    try {
      const result = await request(input)
      await refresh()
      if (input.op !== 'copy') {
        edit(null)
        search('')
        select({ pageId: input.op === 'review' ? result.pageId : result.id })
      }
      tell(message)
    } catch (e) {
      fail(e.message)
    } finally {
      lock(false)
    }
  }
  const create = (item) => edit({ title: '', body: '', ...item })
  return (
    <div className="handbook">
      <aside className="stack">
        <div className="flex">
          <Folders />
          <h3>{p.name}</h3>
        </div>
        <input
          type="search"
          value={query}
          aria-label="Search handbook"
          placeholder="Find a page…"
          onChange={(e) => search(e.target.value)}
        />
        <button onClick={() => create()} disabled={!!draft || busy}>
          <Plus />
          New page
        </button>
        {pages.some((item) => item.pinned) && (
          <button
            className="row"
            aria-current={!!brief}
            disabled={!!draft || busy}
            onClick={() => select({ brief: true })}
          >
            <UsersRound />
            Preview agent brief
          </button>
        )}
        {incoming.length > 0 && <div className="book-label">For review · {incoming.length}</div>}
        {incoming.map((item) => (
          <button
            key={item.id}
            disabled={!!draft || busy}
            className="row"
            aria-current={item.id === proposalId}
            onClick={() => select({ proposalId: item.id })}
          >
            <UsersRound />
            <span className="entry">
              {item.title}
              <small>{item.author}</small>
            </span>
          </button>
        ))}
        <div className="book-label">
          {needle ? 'Results' : 'Pages'} · {needle ? matches.length : pages.length}
        </div>
        <div className="book-index">
          {(needle ? matches : tree(pages)).map((item) => (
            <button
              key={item.id}
              disabled={!!draft || busy}
              aria-current={!proposalId && item.id === pageId}
              className="row"
              style={{ paddingLeft: 8 + Math.min(item.level || 0, 5) * 11 }}
              onClick={() => select({ pageId: item.id })}
            >
              {item.pinned ? (
                <span className="book-star" aria-label="Pinned">
                  ★
                </span>
              ) : (
                <FileCheck2 />
              )}
              <span className="entry">
                {item.title}
                {needle && <small>{item.excerpt}</small>}
              </span>
            </button>
          ))}
        </div>
      </aside>
      <section className="stack" aria-label="Handbook page">
        {draft ? (
          <Editor
            draft={draft}
            pages={pages}
            busy={busy}
            cancel={() => {
              edit(null)
              fail('')
            }}
            save={({ id, version, title, body, pinned, parentId }) =>
              mutate({ op: 'save', pageId: id, version, title, body, pinned, parentId }, 'Page saved')
            }
          />
        ) : !data ? (
          <p>Opening handbook…</p>
        ) : brief && data.direction != null ? (
          <>
            <div className="book-label">Project direction</div>
            <h2>Agent brief</h2>
            <p>
              This is the text Swarm adds to agent instructions, limited to 4,000 characters across all
              pinned pages.
            </p>
            <pre className="card book-brief">{data.direction || 'No pages pinned.'}</pre>
          </>
        ) : data.proposal ? (
          <Proposal {...data} mutate={mutate} busy={busy} />
        ) : data.page ? (
          <Page
            key={data.page.id}
            {...data}
            {...{ pages, select, edit, mutate, busy, latest }}
            projects={projects.filter((item) => item.id !== p.id)}
          />
        ) : (
          <>
            <div className="book-label">Team handbook</div>
            <h2>Give your team a shared direction</h2>
            <p>
              Pin the goals and constraints agents should follow. Review their proposed changes here
              before they reach the team.
            </p>
            <h3>Start with a template</h3>
            {templates.map((item) => (
              <button key={item.title} className="row" onClick={() => create(item)}>
                <FileCheck2 />
                {item.title}
              </button>
            ))}
          </>
        )}
      </section>
    </div>
  )
}
