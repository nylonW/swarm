import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { preview } from '../server/evidence.js'

test('evidence preview is scoped to the project and the submitted files', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'swarm-files-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'root')
  mkdirSync(path)
  const p = {
    path,
    knowledge: {
      reports: [
        {
          id: 'one',
          evidence: [
            'change.diff',
            'shot.png',
            '../outside.png',
            'escape.png',
            'script.svg',
            '.private.png',
          ],
        },
      ],
    },
  }
  writeFileSync(join(path, 'change.diff'), '+hello')
  writeFileSync(join(path, 'shot.png'), 'test')
  writeFileSync(join(dir, 'outside.png'), 'private')
  symlinkSync(join(dir, 'outside.png'), join(path, 'escape.png'))
  assert.equal(preview(p, 'one', 0).text, '+hello')
  assert.match(preview(p, 'one', 1).image, /^data:image\/png/)
  for (const n of [2, 3, 4, 5, 6]) assert.throws(() => preview(p, 'one', n))
  assert.throws(() => preview(p, 'two', 0))
})
