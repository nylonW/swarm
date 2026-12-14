// These labels describe the work. Only recorded parent links grant management.
const specialties = [
  [
    'Marketing',
    'Marketer',
    /\b(marketing|tiktok|instagram|reels?|slideshows?|social media|campaigns?|seo|copywriting|growth)\b/i,
  ],
  [
    'Quality',
    'QA engineer',
    /\b(qa|tests?|testing|tester|regression|playwright|quality assurance|verification)\b/i,
  ],
  [
    'Design',
    'Designer',
    /\b(design(er)?|art(work)?|illustrat(ion|or)|ux|graphics|animation|branding|figma)\b/i,
  ],
  ['Research', 'Researcher', /\b(research(er)?|investiga(te|tion)|explore|survey|benchmark)\b/i],
  [
    'Operations',
    'Platform engineer',
    /\b(devops|infra(structure)?|docker|deploy(ment)?|ci|operations|kubernetes)\b/i,
  ],
  ['Security', 'Security engineer', /\b(security|permissions?|privacy|authentication)\b/i],
  ['Documentation', 'Writer', /\b(writer|docs?|documentation|readme|handbook|guide)\b/i],
  ['Data', 'Analyst', /\b(analytics|analyst|metrics|data science)\b/i],
  ['Engineering', 'Frontend engineer', /\b(front[ -]?end|react|css|ui|interface|component[s]?)\b/i],
  ['Engineering', 'Backend engineer', /\b(back[ -]?end|server|api|database|sql|sqlite|postgres)\b/i],
  [
    'Engineering',
    'Engineer',
    /\b(engineer(ing)?|implement(ation)?|develop(er|ment)?|refactor|code|build|fix)\b/i,
  ],
]

function classify(a) {
  let match = a.marketing && specialties[0]
  for (const text of [a.role, a.name, a.task]) {
    if (match) break
    if (text) match = specialties.find(([, , pattern]) => pattern.test(text))
  }
  a.department ||= a.manager && !a.parentId ? 'Leadership' : match?.[0] || 'General'
  a.role ||= a.manager ? (a.parentId ? 'Team lead' : 'Project lead') : match?.[1] || 'Agent'
  a.marketing ||= a.department === 'Marketing'
}

function timestamp(date) {
  return typeof date === 'number' ? date : Date.parse(date)
}

function assignSeats(all, past) {
  // Process intervals in start order, even when the previous occupant has settled.
  // An open thread owns its desk until the provider records an actual end.
  const pools = new Map()
  const ordered = all
    .filter((a) => a.parentId && !a.manager && Number.isFinite(timestamp(a.created)))
    .sort((a, b) => timestamp(a.created) - timestamp(b.created) || a.id.localeCompare(b.id))
  for (const a of ordered) {
    const key = JSON.stringify([a.parentId, a.department, a.role, a.role === 'Agent' ? a.name : null])
    if (!pools.has(key)) pools.set(key, [])
    const pool = pools.get(key)
    const start = timestamp(a.created)
    let available = null
    for (const seat of pool) {
      if (seat.end <= start && (!available || seat.end > available.end)) available = seat
    }
    if (available) {
      a.seatId = available.agent.seatId
      a.predecessors = [available.agent.id, ...available.agent.predecessors]
      pool.splice(pool.indexOf(available), 1)
    }
    const end = timestamp(a.settled || a.updated)
    if (past.has(a.id) && end >= start) pool.push({ agent: a, end })
  }
}

// Keep identities, messages, approvals and provider routing tied to a.id.
// seatId and predecessors are solely for presentation and browsing past work.
export function organize(p) {
  const all = [...p.agents, ...(p.past || [])]
  const byId = new Map(all.map((a) => [a.id, a]))
  const past = new Set((p.past || []).map((a) => a.id))
  for (const a of all) {
    if (!byId.has(a.parentId) || a.parentId === a.id) a.parentId = null
    a.manager = false
    a.seatId = p.id + '/' + a.id
    a.predecessors = []
    a.task ||= a.name
    a.result ||= ''
    a.reportProgress ||= ''
    a.summary ||= a.result || a.reportProgress
    a.usage ??= null
  }
  // Reject malformed cyclic links without losing valid direct reports.
  const checked = new Set()
  for (const a of all) {
    const path = new Set()
    let node = a
    while (node && !checked.has(node)) {
      if (path.has(node)) {
        let member = node
        do {
          const next = byId.get(member.parentId)
          member.parentId = null
          member = next
        } while (member !== node)
        break
      }
      path.add(node)
      node = byId.get(node.parentId)
    }
    for (const member of path) checked.add(member)
  }
  for (const a of all) if (a.parentId) byId.get(a.parentId).manager = true
  for (const a of all) classify(a)
  assignSeats(all, past)
  const managers = p.agents.filter((a) => a.manager && !a.readonlyReason)
  managers.sort(
    (a, b) =>
      Number(Boolean(a.parentId)) - Number(Boolean(b.parentId)) ||
      Number(b.status === 'Working') - Number(a.status === 'Working') ||
      timestamp(b.updated) - timestamp(a.updated),
  )
  p.leadId = managers[0]?.id || null
  return p
}
