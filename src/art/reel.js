import { paint, hash } from './pixels'
import { zipSync, strToU8 } from 'fflate'
export function surface(w = 1080, h = 1920) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
const colors = [
  ['#151731', '#ffcd57', '#7571f5'],
  ['#102933', '#6aefbc', '#219eae'],
  ['#2e1637', '#ff9983', '#b85ce2'],
]
const ease = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4
function wrap(ctx, text, width) {
  const lines = []
  let line = ''
  for (let word of text.split(/\s+/)) {
    while (ctx.measureText(word).width > width) {
      if (line) {
        lines.push(line)
        line = ''
      }
      let k = 1
      while (k < word.length && ctx.measureText(word.slice(0, k + 1)).width < width) k++
      lines.push(word.slice(0, k))
      word = word.slice(k)
    }
    const next = (line + ' ' + word).trim()
    if (ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}
export function artist(name, variant, custom) {
  const [bg, ink, light] = colors[variant]
  return function draw(canvas, slides, index, time = 1) {
    const ctx = canvas.getContext('2d')
    const { box, glow } = paint(canvas, variant * 9 + index)
    const seed = hash(name + index)
    ctx.save()
    box(0, 0, 1080, 1920, bg)
    glow(500, 1160, 990, light + '95')
    for (let j = 0; j < 68; j++) {
      const x = (j * 337 + seed) % 1080,
        y = (j * 183 + seed - time * 40) % 1940
      box(x, y, 5, 5, '#ffffff25')
      if (j % 9 === 1) {
        box(x - 6, y, 17, 5, ink)
        box(x, y - 6, 5, 17, ink)
      }
    }
    ctx.translate(0, 36 * (1 - ease(time * 6)))
    ctx.fillStyle = ink
    ctx.font = '700 36px "Space Grotesk Variable", sans-serif'
    ctx.fillText(name.toUpperCase(), 94, 292, 680)
    ctx.fillText('0' + (index + 1) + ' / 0' + slides.length, 776, 292)
    const text = slides[index].trim()
    let size = text.length < 45 ? 116 : 98,
      lines
    do {
      ctx.font = '700 ' + size + 'px "Space Grotesk Variable",sans-serif'
      lines = wrap(ctx, text, 830)
      if (lines.length * size < 525) break
      size -= 4
    } while (size > 42)
    const baseline = 376 + size * 0.7
    lines.forEach((v, i) => {
      const f = ease(time * 5 - i * 0.14)
      ctx.fillStyle = i === lines.length - 1 ? ink : '#fffdf8'
      ctx.globalAlpha = 0.4 + 0.6 * f
      ctx.fillText(v, 90 + (1 - f) * 38, baseline + i * size)
    })
    ctx.globalAlpha = 1
    const top = Math.max(850, baseline + size * (lines.length - 1) + 94)
    const h = 562
    ctx.save()
    ctx.translate(540, top + h / 2 + 80 * (1 - ease(time * 4)))
    const s = 0.92 + 0.08 * ease(time * 4)
    ctx.scale(s, s)
    ctx.rotate((index % 2 ? -1 : 1) * (0.025 + Math.sin(time * 4) * 0.009))
    const rect = (pad, color) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(-448 - pad, -h / 2 - pad, 896 + pad * 2, h + pad * 2, 36 + pad)
      ctx.fill()
    }
    ctx.save()
    ctx.translate(0, 20)
    rect(12, '#080e23')
    ctx.restore()
    rect(12, ink)
    rect(0, bg)
    ctx.clip()
    if (custom) {
      ctx.imageSmoothingEnabled = true
      const ratio = Math.min(896 / custom.width, h / custom.height)
      ctx.drawImage(
        custom,
        (-custom.width * ratio) / 2,
        (-custom.height * ratio) / 2,
        custom.width * ratio,
        custom.height * ratio,
      )
    } else {
      glow(0, 0, 540, light + 'dd')
      for (let j = 0; j < 14; j++) {
        const t = time * 0.52 + j * 0.45
        ctx.save()
        ctx.translate(Math.sin(t) * 305, Math.cos(t) * 183)
        ctx.rotate(t)
        const side = 40 + Math.cos(t) * 24
        box(-side / 2, -side / 2, side, side, j % 2 ? ink : light)
        ctx.restore()
      }
      ctx.fillStyle = '#fff'
      ctx.font = '700 132px "Space Grotesk Variable",sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(name, 0, 0, 580)
    }
    ctx.restore()
    for (let j = 0; j < slides.length; j++) box(94 + j * 74, 1580, 58, 9, j <= index ? ink : '#ffffff44')
    ctx.restore()
  }
}
export async function exportKit({ post, variant, name, custom, video, update }) {
  await document.fonts.ready
  const draw = artist(name, variant, custom)
  const canvas = surface()
  const files = { 'caption.txt': strToU8(post.caption) }
  for (let i = 0; i < post.slides.length; i++) {
    draw(canvas, post.slides, i)
    const blob = await new Promise((r) => canvas.toBlob(r))
    files['slide-0' + (i + 1) + '.png'] = new Uint8Array(await blob.arrayBuffer())
  }
  if (video) {
    if (!window.VideoEncoder)
      throw Error('Use a browser with H.264 WebCodecs support or choose the slides export.')
    const { Output, BufferTarget, Mp4OutputFormat, CanvasSource } = await import('mediabunny')
    const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() })
    const track = new CanvasSource(canvas, { codec: 'avc', bitrate: 6800000 })
    output.addVideoTrack(track, { frameRate: 30 })
    await output.start()
    const frames = 81
    for (let i = 0; i < post.slides.length * frames; i++) {
      draw(canvas, post.slides, Math.floor(i / frames), (i % frames) / frames)
      await track.add(i / 30, 1 / 30)
      if (i % 6 === 0) update(Math.round((i * 100) / (post.slides.length * frames)))
    }
    await output.finalize()
    files['reel.mp4'] = new Uint8Array(output.target.buffer)
  }
  const url = URL.createObjectURL(new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name.replace(/[^\w-]/g, '-') + '-post-' + (variant + 1) + '.zip'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
