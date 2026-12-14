import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const uri = 'ui://swarm/office-v1.html'
const port = Number(process.env.SWARM_PORT || 5173)
const fixed = process.env.SWARM_PROJECT
async function request(body) {
  const res = await fetch('http://127.0.0.1:' + port + '/api/' + (body ? 'action' : 'state'), {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    ...(body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  }).catch(() => {
    throw Error('Start Swarm locally and verify SWARM_PORT.')
  })
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Swarm unavailable.')
  return result
}
async function scope() {
  const data = await request()
  const matches = data.projects.filter((p) =>
    fixed
      ? p.id === fixed || p.path === fixed
      : !p.demo &&
        (p.path === process.cwd() ||
          p.agents.some((a) => a.worktreePath && resolve(a.worktreePath) === process.cwd())),
  )
  if (matches.length !== 1)
    throw Error(
      'Set SWARM_PROJECT to one exact project ID or absolute project path from npm run swarm -- list.',
    )
  return matches[0]
}
function member(p, id, required) {
  const own =
    process.env.SWARM_AGENT || process.env.CODEX_THREAD_ID || process.env.CLAUDE_CODE_SESSION_ID
  const matches = p.agents.filter((a) => (own ? a.id === own || a.nativeId === own : a.id === id))
  const a = matches.length === 1 ? matches[0] : null
  if ((id && a?.id !== id) || (required && !a))
    throw Error(
      'Cannot identify this active worker. Check SWARM_AGENT or supply your own project agentId when no session ID is available.',
    )
  return a
}
function office(p) {
  return {
    name: p.name,
    agents: p.agents.map(
      ({ name, handle, role, department, status, manager, provider, progress, pending }) => ({
        name,
        handle,
        role,
        department,
        status,
        manager,
        provider,
        progress,
        pending,
      }),
    ),
    reports: p.knowledge.reports
      .slice(0, 30)
      .map(({ title, agentName, kind, status, time }) => ({ title, agentName, kind, status, time })),
    pages: p.knowledge.pages.map(({ title, pinned }) => ({ title, pinned })),
  }
}
export function createTools({ readonly = false } = {}) {
  const server = new McpServer({ name: 'swarm', version: '0.2.0' })
  const identity = {
    agentId: z
      .string()
      .optional()
      .describe(
        'Your current Swarm thread ID, if the host did not pass it. Never select another worker.',
      ),
  }
  function tool(name, description, inputSchema, run, write = false) {
    if (write && readonly) return
    server.registerTool(
      name,
      {
        description,
        inputSchema,
        annotations: {
          readOnlyHint: !write,
          destructiveHint: false,
          openWorldHint: false,
          idempotentHint: !write,
        },
        ...(name === 'swarm_office'
          ? { _meta: { ui: { resourceUri: uri }, 'openai/outputTemplate': uri } }
          : {}),
      },
      async (args) => {
        try {
          const p = await scope()
          const value = await run(p, args)
          return {
            content: [{ type: 'text', text: JSON.stringify(value) }],
            ...(name === 'swarm_office' ? { structuredContent: value } : {}),
          }
        } catch (error) {
          return { isError: true, content: [{ type: 'text', text: error.message }] }
        }
      },
    )
  }
  const mimeType = 'text/html;profile=mcp-app'
  server.registerResource(
    'Swarm office',
    uri,
    { mimeType, description: 'View the current project team, hand raises and checkpoints.' },
    async () => ({
      contents: [
        { uri, mimeType, text: readFileSync(new URL('./widget.html', import.meta.url), 'utf8') },
      ],
    }),
  )
  tool('swarm_office', 'Show the project office, current team and latest reports.', {}, office)
  tool(
    'swarm_get_context',
    'Read the approved project direction, reporting chain, previous desk handoff and recent decisions.',
    readonly ? {} : identity,
    async (p, args) => {
      const a = readonly ? null : member(p, args.agentId, false)
      const { direction } = await request({ action: 'brief', project: p.id })
      const reports = p.knowledge.reports.filter(
        (r) => r.decision || r.status === 'pending' || r.kind === 'manager' || r.agentId === a?.id,
      )
      return {
        project: p.name,
        direction,
        me: a?.id,
        manager: a?.parentId || p.leadId,
        handoff: a?.handoff,
        team: p.agents.map(({ id, name, handle, parentId, role, department, status }) => ({
          id,
          name,
          handle,
          parentId,
          role,
          department,
          status,
        })),
        pages: p.knowledge.pages.map(({ id, title, version, pinned }) => ({
          id,
          title,
          version,
          pinned,
        })),
        reports: reports.slice(0, 20).map(({ id, agentId, title, kind, status, decision }) => ({
          id,
          agentId,
          title,
          kind,
          status,
          decision,
        })),
      }
    },
  )
  tool(
    'swarm_read_report',
    'Read project evidence and the boss decision for a report.',
    { reportId: z.string() },
    (p, { reportId }) => {
      const r = p.knowledge.reports.find((r) => r.id === reportId)
      if (!r) throw Error('Report unavailable in this project.')
      return r
    },
  )
  tool(
    'swarm_search_handbook',
    'Search approved project pages.',
    { query: z.string() },
    async (p, { query }) => request({ action: 'knowledge', op: 'search', query, project: p.id }),
  )
  tool(
    'swarm_read_page',
    'Read one approved project page.',
    { pageId: z.string() },
    async (p, { pageId }) => request({ action: 'knowledge', op: 'read', pageId, project: p.id }),
  )
  const fields = { ...identity, title: z.string().min(1).max(160), body: z.string().min(1).max(12000) }
  tool(
    'swarm_update_knowledge',
    'Propose a new handbook page or replacement for boss review.',
    { ...fields, pageId: z.string().optional(), version: z.number().int().optional() },
    async (p, { agentId, title, body, pageId, version }) => {
      const a = member(p, agentId, true)
      if (pageId && !version) throw Error('Read the page first and provide its version.')
      return request({
        action: 'knowledge',
        op: 'propose',
        project: p.id,
        id: a.id,
        run: a.run,
        title,
        body,
        pageId,
        version,
      })
    },
    true,
  )
  const kinds = {
    report_progress: ['progress', 'Record completed work and current progress.'],
    submit_checkpoint: [
      'checkpoint',
      'Submit a review checkpoint with evidence and wait for a decision.',
    ],
    request_decision: ['question', 'Ask the boss to choose between approaches.'],
    raise_hand: ['question', 'Ask for clarification before proceeding.'],
    report_blocker: ['blocker', 'Explain a blocker and what would unblock you.'],
    submit_deliverable: ['deliverable', 'Submit completed work with evidence for final acceptance.'],
    report_to_manager: ['manager', 'Post an update to the shared project and HQ for manager review.'],
  }
  for (const [suffix, [kind, description]] of Object.entries(kinds)) {
    const evidence = z.array(z.string().max(2048)).max(16)
    tool(
      'swarm_' + suffix,
      description,
      {
        ...fields,
        progress: z.number().int().min(0).max(100).optional(),
        evidence: ['checkpoint', 'deliverable'].includes(kind) ? evidence.min(1) : evidence.optional(),
        options: z.array(z.string()).max(16).optional(),
      },
      async (p, { agentId, ...report }) => {
        const a = member(p, agentId, true)
        const result = await request({
          action: 'report',
          kind,
          project: p.id,
          id: a.id,
          run: a.run,
          ...report,
        })
        return { reportId: result.id, status: result.status }
      },
      true,
    )
  }
  return server
}
