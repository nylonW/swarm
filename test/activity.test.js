import test from 'node:test'
import assert from 'node:assert/strict'
import { activityAt } from '../src/activity.js'

test('desk routines reflect the actual thread state, stagger workers and resume at the same phase', () => {
  const poses = (status) =>
    new Set(Array.from({ length: 400 }, (_, i) => activityAt(status, 418, i * 100).pose))
  for (const status of ['Idle', 'Settled', 'Working', 'Failed', 'Review', 'Question']) {
    assert.equal(poses(status).has('typing'), status === 'Working')
    assert.equal(poses(status).has('wave'), status === 'Question')
  }
  assert.ok(['rest', 'coffee', 'stretch', 'looking'].every((name) => poses('Idle').has(name)))
  assert.ok(poses('Review').has('notes'))
  assert.ok(new Set(Array.from({ length: 60 }, (_, s) => activityAt('Idle', s, 10000).pose)).size >= 4)
  for (const seed of [0, 1, 123, 1767592]) {
    const now = Date.now()
    const frame = activityAt('Idle', seed, now)
    assert.deepEqual(frame, activityAt('Idle', seed, now))
    assert.ok(frame.elapsed >= 0 && frame.elapsed < frame.duration)
    assert.equal(activityAt('Idle', seed, now + frame.duration - frame.elapsed).elapsed, 0)
  }
})
