export function hash(str) {
  let n = 2166136261
  for (const c of String(str)) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  return n >>> 0
}
export function paint(canvas, seed) {
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  let n = hash(seed)
  const rand = (limit) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return Math.floor((n / 4294967296) * limit)
  }
  const box = (x, y, w, h, c) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const frame = (x, y, w, h, c, edge = '#1b192f') => {
    box(x, y, w, h, edge)
    box(x + 1, y + 1, w - 2, h - 2, c)
  }
  const bevel = (x, y, w, h, c, highlight, shade = '#242039') => {
    frame(x, y, w, h, c)
    box(x + 1, y + 1, w - 2, 1, highlight)
    box(x + 1, y + h - 2, w - 2, 1, shade)
  }
  function steps(x, y, w, h, start, end) {
    const color = (val) => val.match(/\w\w/g).map((a) => parseInt(a, 16))
    const a = color(start),
      b = color(end)
    for (let i = 0; i < h; i++)
      box(x, y + i, w, 1, 'rgb(' + a.map((v, k) => Math.round(v + ((b[k] - v) * i) / h)).join(',') + ')')
  }
  const dot = (x, y, r, c) => {
    for (let i = -r; i <= r; i++) {
      let dx = Math.round(Math.sqrt(r * r - i * i))
      box(x - dx, y + i, 2 * dx + 1, 1, c)
    }
  }
  function glow(x, y, r, c) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, c)
    g.addColorStop(1, 'transparent')
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    box(x - r, y - r, 2 * r, 2 * r, g)
    ctx.restore()
  }
  return { ctx, rand, box, frame, bevel, steps, dot, glow }
}
export function skyline(p, x, y, w, h) {
  const { ctx, rand, box, steps } = p
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  steps(x, y, w, h, '776eb8', 'f9a390')
  for (let i = 0; i < w / 16; i++) {
    let cx = x + rand(w),
      cy = y + rand(Math.ceil(h * 0.55))
    box(cx, cy, rand(32) + 3, 1, '#ffd3b555')
    box(cx + 4, cy - 1, rand(13) + 3, 1, '#ffd3b533')
  }
  for (let layer = 0; layer < 3; layer++) {
    let c = ['#ac7da6', '#765d91', '#48446e'][layer]
    for (let bx = x; bx < x + w;) {
      const bw = 3 + rand(Math.ceil(h / 4)),
        by = y + h - rand(Math.ceil(h * 0.52)) - h * (0.27 - layer * 0.095)
      box(bx, by, bw, h, c)
      box(bx + 1, by - 2, bw - 3, 3, c)
      if (rand(4) === 1) {
        box(bx + 2, by - 5, 1, 6, c)
        box(bx + 2, by - 5, 1, 1, '#ffc399')
      }
      for (let a = bx + 1; a < bx + bw - 1; a += 3)
        for (let b = by + 2; b < y + h; b += 3)
          if (rand(4) === 0) box(a, b, 1, 1, rand(2) ? '#ffd59d' : '#efa696')
      bx += bw + rand(3)
    }
  }
  ctx.restore()
}
