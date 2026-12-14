import { extname, relative, resolve, isAbsolute } from 'node:path'
import { openSync, closeSync, constants, realpathSync, fstatSync, readFileSync } from 'node:fs'

const formats = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.diff': 'text/plain',
  '.patch': 'text/plain',
}
// Only serve evidence explicitly referenced by this report. Never render HTML or SVG.
export function preview(p, reportId, index) {
  const report = p.knowledge.reports.find((r) => r.id === reportId)
  const item = report?.evidence[index]
  const mime = typeof item === 'string' && formats[extname(item).toLowerCase()]
  if (
    !p.path ||
    !mime ||
    !Number.isInteger(index) ||
    isAbsolute(item) ||
    item.split(/[\\/]/).some((s) => s.startsWith('.'))
  )
    throw Error('Use a project-relative screenshot or diff.')
  const root = realpathSync(p.path)
  const path = realpathSync(resolve(root, item))
  const rel = relative(root, path)
  if (
    isAbsolute(rel) ||
    rel.split(/[\\/]/).some((s) => s.startsWith('.')) ||
    formats[extname(path).toLowerCase()] !== mime
  )
    throw Error('Evidence must stay inside this project.')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const st = fstatSync(fd)
    if (!st.isFile() || st.size > (mime === 'text/plain' ? 500000 : 8000000))
      throw Error('Evidence is too large to preview.')
    const value = readFileSync(fd)
    return mime === 'text/plain'
      ? { text: value.toString('utf8') }
      : { image: 'data:' + mime + ';base64,' + value.toString('base64') }
  } finally {
    closeSync(fd)
  }
}
