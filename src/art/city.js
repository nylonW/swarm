import { paint, hash, skyline } from './pixels'
const ink = '#1a1b36'
const palettes = [
  ['#364769', '#586f98', '#92b3d2', '#60dcff', '#255278'],
  ['#735061', '#a86960', '#f2ac75', '#ffce63', '#925751'],
  ['#654469', '#965b7e', '#da94ac', '#ff9dcb', '#9b5674'],
  ['#784655', '#b45f55', '#f29664', '#ffa762', '#a4554c'],
  ['#31515d', '#467574', '#80b8a4', '#67efb9', '#307376'],
  ['#524972', '#7d719b', '#b0a1cb', '#cc9dff', '#795f99'],
]
function tree(p, x, y, r, pink = false) {
  const { box, frame, rand, dot } = p
  const c = pink
    ? ['#512f54', '#874370', '#c05d84', '#e9879d', '#ffb591']
    : ['#16293f', '#20425a', '#285b61', '#398073', '#64a075']
  box(x - r + 2, y - 2, 2 * r, 3, '#15193188')
  frame(x - 2, y - 11, 5, 12, '#694054')
  box(x, y - 8, 1, 7, '#b2745f')
  const clusters = [
    [-0.5, 0, 0.62],
    [0.45, 0, 0.65],
    [0, -0.52, 0.79],
    [0, 0.25, 0.58],
  ]
  for (let k = 0; k < 3; k++)
    for (let [dx, dy, size] of clusters)
      dot(Math.round(x + r * dx), Math.round(y - 5 - r + r * dy - k), Math.round(r * size) - k, c[k])
  for (let i = 0; i < r * 3; i++) {
    const dx = rand(r * 2) - r,
      dy = rand(r) - r
    const yy = y - 6 - r + dy + Math.round(Math.abs(dx) * 0.48)
    box(x + dx, yy, rand(3) + 1, 2, dy < -r * 0.56 ? c[3] : c[1])
    if (i % 4 === 0) box(x + dx, yy - 1, 2, 1, c[4])
  }
}
function lamp({ box, bevel, glow }, x, y) {
  box(x - 3, y - 1, 7, 2, ink)
  box(x - 1, y - 17, 3, 17, ink)
  box(x, y - 16, 1, 15, '#956777')
  bevel(x - 3, y - 22, 7, 8, '#ffe9a7', '#faac64', '#ffb461')
  box(x - 4, y - 22, 9, 1, ink)
  box(x - 1, y - 24, 3, 2, ink)
  glow(x, y - 19, 13, '#ff934773')
}
function car({ box, frame, bevel }, x, y, c) {
  box(x - 1, y, 27, 3, '#13162d99')
  frame(x + 2, y - 2, 5, 5, '#505376')
  frame(x + 17, y - 2, 5, 5, '#505376')
  bevel(x, y - 7, 25, 8, c, '#ffffff77', '#21213966')
  bevel(x + 5, y - 12, 14, 8, c, '#ffffff77', '#21213966')
  box(x + 6, y - 9, 11, 4, '#272b4c')
  box(x + 11, y - 9, 1, 5, c)
  box(x + 6, y - 9, 4, 1, '#73afd4')
  box(x, y - 4, 2, 2, '#ff685f')
  box(x + 22, y - 5, 3, 2, '#ffeda1')
}
function building(p, x, y, i, id) {
  const { box, frame, bevel, steps, rand, glow, dot } = p
  const [dark, wall, lit, accent, tint] = palettes[i]
  const variant = hash(id + 'roof') % 4
  const n = hash(id),
    wide = 54 + (n % 4) * 2
  function rim(cx, cy, w) {
    bevel(cx - w - 2, cy - 3, w * 2 + 4, 7, dark, lit, ink)
    box(cx - w, cy + 4, 2 * w, 2, '#20193688')
  }
  function block(cx, base, w, h) {
    frame(cx - w, base - h, w * 2, h + 1, wall)
    box(cx - w + 1, base - h + 1, 3, h - 1, lit)
    box(cx + w - 6, base - h + 1, 5, h - 1, dark)
    for (let b = base - h + 6; b < base; b += 6) {
      box(cx - w + 1, b, 2 * w - 2, 1, '#2416363d')
      for (let j = 0; j < w / 5; j++) box(cx - w + rand(w * 2 - 5), b - 2, 3, 1, '#fac5ac26')
    }
    rim(cx, base - h, w)
  }
  function windows(cx, base, count, w, h, arch = false) {
    let left = cx - Math.floor(((w + 3) * count) / 2) + 1
    for (let j = 0; j < count; j++) {
      let a = left + j * (w + 3),
        b = base - h
      let on = rand(7) > 1
      if (arch) {
        frame(a + 2, b - 3, w - 4, 6, dark)
        box(a + 3, b - 4, w - 6, 2, ink)
        box(a + 3, b - 2, w - 6, 3, on ? '#ffc078' : lit)
      }
      frame(a, b, w, h, dark)
      if (on) steps(a + 2, b + 2, w - 4, h - 4, rand(4) ? 'ffb069' : 'ed8874', 'ffe2a1')
      else steps(a + 2, b + 2, w - 4, h - 4, '303252', '6185a0')
      if (i === 0 || i === 4 || i === 5) {
        box(a + 2, b + 2, w - 4, h - 4, on && rand(4) === 0 ? '#ffb98966' : tint + 'ab')
        box(a + 2, b + 2, w - 4, 2, accent + '99')
        box(a + 3, b + 3, 1, h - 6, '#ebf3ff55')
        if (on) {
          box(a + 3, base - 5, w - 6, 2, accent + '77')
          glow(a + w / 2, b + h / 2, w * 0.68, accent + '26')
        }
      }
      box(a + 1, b + Math.floor(h * 0.38), w - 2, 1, dark)
      box(a + Math.floor(w / 2), b + 1, 1, h - 2, dark)
      for (let k = 0; k < 3; k++) box(a + 2 + rand(w - 5), base - 3 - rand(3), 2, 3, '#281f3c7f')
      box(a - 1, base, w + 2, 1, lit)
    }
  }
  function mast(a, b, h) {
    box(a - 1, b - h, 3, h, ink)
    box(a, b - h, 1, h, lit)
    for (let j = 0; j < 2; j++) box(a - 4, b - 6 - j * 4, 9, 1, ink)
    box(a - 1, b - h - 2, 3, 3, '#ff726d')
    glow(a, b - h, 7, '#fe544789')
  }
  function vent(a, b) {
    bevel(a, b - 9, 17, 10, '#4c4a68', '#a097aa', '#302943')
    for (let i = 0; i < 3; i++) box(a + 3, b - 6 + i * 2, 11, 1, '#23203d')
  }
  function gable(cx, cy, w) {
    for (let k = w; k > 0; k--) {
      const h = Math.round((w - k) * 0.53)
      box(cx - k, cy - h, k * 2, h + 4, wall)
      box(cx - k, cy - h - 5, k * 2, 5, ink)
      box(cx - k, cy - h - 4, k * 2, 2, lit)
    }
    dot(cx, cy - 5, 6, ink)
    dot(cx, cy - 5, 4, '#ffcf83')
    box(cx, cy - 9, 1, 9, dark)
    box(cx - 4, cy - 5, 9, 1, dark)
  }
  box(x - wide - 3, y - 1, 2 * wide + 8, 5, '#1d203b99')
  if (variant === 3 && i !== 1 && i !== 4) mast(x + 41, y - 58, 23)
  if (i === 1) {
    mast(x, y - 99, 14)
    block(x, y, 17, 98)
    block(x, y, 31, 86)
    block(x, y, wide, 68)
    for (const dir of [-1, 1]) {
      const cx = x + dir * 37
      for (let j = 0; j < 3; j++) windows(cx, y - 7 - j * 19, 3, 8, 15)
      block(x + dir * 21, y, 6, 79)
      box(x + dir * 21 - 1, y - 76, 2, 69, accent)
    }
    block(x, y, 16, 92)
    for (let j = 0; j < 3; j++) windows(x, y - 31 - j * 19, 2, 10, 16)
    for (let d = -1; d <= 1; d++) box(x + d * 5 - 1, y - 91, 2, 8, accent)
  } else if (i === 2 || i === 3) {
    if (i === 3) {
      for (let a of [-39, -23]) {
        frame(x + a, y - 89, 10, 40, wall)
        bevel(x + a - 1, y - 91, 12, 5, lit, wall, dark)
        box(x + a + 1, y - 76, 8, 4, lit)
      }
    } else {
      const a = x + 34,
        b = y - 65
      frame(a - 7, b - 22, 3, 27, dark)
      frame(a + 4, b - 22, 3, 27, dark)
      bevel(a - 9, b - 26, 19, 18, wall, lit, dark)
      for (let k = 0; k < 6; k++) box(a - 10 + k, b - 26 - k, 21 - k * 2, 1, ink)
      box(a - 8, b - 15, 17, 2, dark)
    }
    vent(x + (i === 2 ? -37 : 18), y - 63)
    block(x, y, wide, 62)
    for (let d of [-1, 1]) for (let j of [0, 1]) windows(x + d * 35, y - 6 - j * 27, 2, 14, 20, true)
    block(x, y, 17, 64)
    gable(x, y - 66, 19)
    windows(x, y - 31, 1, 23, 20, true)
  } else {
    let h = i === 4 ? 50 : 58 + variant * 3
    if (variant % 2 === 0 && i !== 4) {
      vent(x - 48, y - h)
    }
    if (i === 0) {
      mast(x - 31, y - h, 23)
      vent(x + 21, y - h)
      block(x, y, 23, 76)
    }
    if (i === 4) {
      for (let d of [-1, 1]) tree(p, x + d * 17, y - 59, 8)
      block(x, y, 34, 68)
      windows(x, y - 49, 4, 12, 14)
    }
    if (i === 5) {
      dot(x, y - h, 25, ink)
      dot(x, y - h, 23, '#6666a2')
      dot(x, y - h, 20, '#9296cf')
      for (let k = -22; k <= 22; k++) {
        const off = Math.round(Math.sqrt(22 * 22 - k * k))
        box(x + k, y - h - off, 1, 2, '#e1c7fc')
        box(x + Math.round(k * 0.62), y - h - off, 1, 2, '#484177')
      }
      box(x - 19, y - h - 13, 39, 2, '#484177')
      vent(x - 48, y - h)
      vent(x + 31, y - h)
    }
    block(x, y, wide, h)
    for (let d of [-1, 1]) {
      const cx = x + d * 35
      windows(cx, y - 6, 2, 14, 16)
      windows(cx, y - 27, 2, 14, h - 35)
    }
    for (let d of [-1, 1]) {
      box(x + d * 17 - 2, y - h + 2, 5, h - 2, dark)
      box(x + d * 17, y - h + 3, 1, h - 5, accent)
    }
    windows(x, y - 30, 1, 25, h - 37)
    box(x - wide + 3, y - h, wide * 2 - 6, 1, accent)
    if (i === 4) {
      for (let j = -49; j < 50; j += 5) {
        box(x + j, y - h - 5, 5, 3, '#427363')
        box(x + j, y - h - 6, 4, 1, '#82b66e')
      }
    }
  }
  bevel(x - 16, y - 23, 32, 24, dark, lit, ink)
  frame(x - 11, y - 19, 22, 20, '#ffbb79')
  box(x - 9, y - 12, 18, 10, '#ffdc98')
  box(x - 10, y - 14, 20, 2, dark)
  box(x - 1, y - 18, 2, 17, dark)
  bevel(x - 18, y - 25, 36, 7, dark, lit, ink)
  box(x - 14, y - 23, 28, 2, accent)
  for (let k = 0; k < 3; k++)
    box(x - 13 - k * 2, y + k * 2, 26 + k * 4, 2, k % 2 ? '#736782' : '#b89b9c')
  glow(x, y - 6, 22, '#ff974754')
}
export const lots = [105, 300, 495]
export function drawCity(canvas, projects, district) {
  const p = paint(canvas, 'city' + district)
  const { box, frame, bevel, rand, dot, steps } = p
  box(0, 0, 600, 340, '#32344f')
  if (!district) skyline(p, 0, 0, 600, 65)
  for (let row = 0; row < 2; row++) {
    const y = 145 + row * 141
    let road = y + 29
    if (!row && !district) {
      for (let x = 0; x < 600; x += 19) tree(p, x, y - 62, 12)
    }
    for (let x = 0; x < 600; x += 13) box(x, road + 11, 7, 1, '#ada3a4')
    const top = row || district ? y - 88 : y - 78
    for (let j = 0; j < 3; j++) {
      const x = lots[j],
        a = j + 3 * row,
        item = projects[a]
      bevel(x - 80, top, 160, y - top + 29, '#776f88', '#c8aba8', '#4f506f')
      for (let i = -78; i <= 76; i += 11) box(x + i, y, 1, 26, '#615f79')
      for (let b = 0; b <= 26; b += 8) box(x - 79, y + b, 158, 1, '#625f7b')
      box(x - 79, y + 25, 158, 2, '#b5a1a1')
      frame(x - 75, top + 5, 150, y - top - 3, '#31605b', '#1d3242')
      for (let k = 0; k < 130; k++) box(x - 74 + rand(145), top + 7 + rand(y - top - 7), 2, 1, '#587a66')
      for (let d of [-1, 1]) {
        for (let k = 0; k < 3; k++)
          tree(p, x + d * 66, y - 46 + k * 17, 10 + rand(3), k === 2 && j === 2)
      }
      if (item) building(p, x, y, item.style, item.id)
      else {
        for (let k = 0; k < 3; k++) tree(p, x + rand(60) - 30, y - 35, 12)
        box(x - 6, y - 26, 12, 30, '#b29983')
        dot(x, y - 24, 17, '#918498')
        dot(x, y - 24, 14, '#5ea0ad')
        dot(x, y - 24, 8, '#87c6c2')
      }
      for (let d of [-1, 1]) {
        tree(p, x + d * 62, y + 2, 11, (j + row) % 3 === 0)
        for (let b = 0; b < 4; b++) {
          const cx = x + d * (23 + b * 7)
          dot(cx, y - 1, 5, '#182c41')
          dot(cx, y - 3, 4, '#3f7765')
          box(cx - 2, y - 6, 4, 2, '#639469')
          box(cx, y - 5, 2, 2, rand(2) ? '#ff9587' : '#ffc88f')
        }
        lamp(p, x + d * 54, y + 17)
      }
    }
    for (const x of [202, 397]) {
      for (let t = 0; t < 6; t++) box(x - 9, road + 2 + t * 4, 18, 2, '#b7b0be')
      for (let b = top + 10; b < road - 5; b += 14) box(x, b, 1, 7, '#948ea4')
    }
    car(p, 44 + row * 89, road + 9, row ? '#e59b56' : '#839bce')
    car(p, 451 + row * 55, road + 17, row ? '#8497ba' : '#ca6870')
  }
  for (let side of [0, 599]) for (let y = 72; y < 350; y += 20) tree(p, side, y, 14)
  for (let x = 0; x < 615; x += 18) tree(p, x, 365 + rand(8), 14)
}
