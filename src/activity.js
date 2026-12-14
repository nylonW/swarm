import { hash } from './art/pixels.js'

// These are presentation-only. Never advance an agent's T3 status on a timer.
const routines = {
  Working: [
    ['typing', 7],
    ['reading', 3],
    ['typing', 6],
    ['thinking', 3],
    ['typing', 8],
    ['coffee', 4],
  ],
  Idle: [
    ['looking', 5],
    ['coffee', 4],
    ['reading', 5],
    ['stretch', 3],
    ['looking', 4],
    ['rest', 7],
  ],
  Question: [
    ['wave', 4],
    ['looking', 4],
    ['wave', 3],
    ['thinking', 4],
  ],
  Review: [
    ['notes', 6],
    ['looking', 4],
    ['coffee', 4],
    ['reading', 5],
  ],
  Failed: [
    ['thinking', 4],
    ['reading', 5],
  ],
  Settled: [
    ['rest', 10],
    ['looking', 5],
    ['coffee', 4],
    ['reading', 7],
    ['stretch', 3],
  ],
}
export function activityAt(status, seed, now) {
  const cycle = routines[status] || routines.Idle
  const tempo = 900 + (hash(seed + 'tempo') % 201)
  const period = cycle.reduce((sum, [, duration]) => sum + duration * tempo, 0)
  let elapsed = (now + hash(seed + 'routine')) % period
  for (const [pose, length] of cycle) {
    const duration = length * tempo
    if (elapsed < duration) return { pose, duration, elapsed }
    elapsed -= duration
  }
}
