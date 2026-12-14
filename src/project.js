// Both HQ and the city use the same definition of an actionable item.
export function needsAttention(a) {
  return ['Question', 'Failed', 'Review'].includes(a.status)
}
export function attentionCount(p) {
  const { reports = [], proposals = [] } = p.knowledge || {}
  return (
    p.agents.filter(needsAttention).length +
    reports.filter((r) => r.status === 'pending').length +
    proposals.filter((q) => q.status === 'pending').length
  )
}
export const roster = (p) => [...p.agents, ...(p.past || [])]
export const lead = (p) => p.agents.find((a) => a.id === p.leadId)
export const date = (time, dateStyle = 'short') =>
  time ? new Date(time).toLocaleString(undefined, { dateStyle, timeStyle: 'short' }) : ''
