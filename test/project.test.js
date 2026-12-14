import { test } from 'node:test'
import assert from 'node:assert/strict'
import { attentionCount, lead, roster } from '../src/project.js'

test('city, HQ and inbox count the same open threads, reports and handbook proposals', () => {
  const p = {
    agents: [
      { id: 'manager', status: 'Working' },
      { id: 'qa', status: 'Review' },
      { id: 'dev', status: 'Question' },
      { id: 'ops', status: 'Failed' },
    ],
    past: [{ id: 'former', status: 'Settled' }],
    leadId: 'manager',
    knowledge: {
      reports: [{ status: 'resolved' }, { status: 'info' }, { status: 'pending' }],
      proposals: [{ status: 'pending' }, { status: 'accepted' }],
    },
  }
  assert.equal(attentionCount(p), 5)
  assert.equal(lead(p).id, 'manager')
  assert.equal(roster(p).length, 5)
  assert.equal(lead({ ...p, leadId: 'former' }), undefined)
  assert.equal(attentionCount({ agents: [] }), 0)
})
