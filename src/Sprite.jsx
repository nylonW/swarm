import React from 'react'
import { hash } from './art/pixels'

export const uniforms = {
  Claude: ['#ec845e', '#a34a43', '#ffca87'],
  OpenAI: ['#49c3ae', '#2b727c', '#a8f2d4'],
  Gemini: ['#768ce2', '#594ca3', '#b7d5ff'],
  NEON: ['#a6d963', '#50825f', '#eff599'],
  Other: ['#a8b4cf', '#4f5f80', '#edf0ff'],
}
export const skinTones = [
  ['#ffdaae', '#dfa173', '#ffefe0', '#ef9874'],
  ['#c37852', '#8a4c40', '#f3ac72', '#af5548'],
  ['#ffcc97', '#cb7958', '#ffeabd', '#f79574'],
  ['#8c5142', '#5a3541', '#cc885c', '#b95951'],
  ['#f3af7c', '#ba6747', '#ffcf98', '#df755c'],
  ['#ffe2c1', '#e9a47f', '#fff3d4', '#ff9b86'],
]
const hairColors = [
  ['#694143', '#482c3c', '#965651', '#bd7560'],
  ['#33334b', '#222033', '#4b4c6a', '#79748d'],
  ['#a74e34', '#713342', '#dd753c', '#ffab5e'],
  ['#d89341', '#94503d', '#f6ba50', '#ffe184'],
  ['#665180', '#3e355b', '#8971a4', '#b99ac6'],
  ['#454055', '#2c293f', '#666078', '#94879a'],
  ['#d3bca7', '#806979', '#ffdfb5', '#fff5dc'],
  ['#914e63', '#5e3554', '#c36c7b', '#fca58a'],
]
export function traits(seed) {
  let n = hash(seed)
  const pick = (max) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return Math.floor((n / 4294967296) * max)
  }
  return {
    hair: pick(8),
    cut: pick(9),
    skin: pick(6),
    glasses: pick(6),
    mouth: pick(4),
    gear: pick(10),
    outfit: pick(7),
    beard: pick(10),
    ear: pick(3),
    eyes: pick(5),
  }
}
function drawCharacter(provider, seed, seated) {
  const a = traits(seed)
  const [cloth, deep, light] = uniforms[provider] || uniforms.Other
  const [skin, shade, shine, blush] = skinTones[a.skin]
  const [hair, low, mid, high] = hairColors[a.hair]
  const ink = '#201c32',
    white = '#ffeed1'
  const pixels = new Map()
  let group = 'body'
  function r(x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) pixels.set((y + dy) * 32 + x + dx, [color, group])
  }
  const line = (x, y, w, c) => r(x, y, w, 1, c)
  const border = (x, y, w, h, c) => {
    r(x, y, w, h, ink)
    r(x + 1, y + 1, w - 2, h - 2, c)
  }
  function round(x, y, w, h, color) {
    r(x + 2, y, w - 4, h, color)
    r(x + 1, y + 1, w - 2, h - 2, color)
    r(x, y + 2, w, h - 4, color)
  }
  // Back hair, headphones and the edge of the chair.
  if (seated) {
    round(2, 15, 24, 16, ink)
    round(3, 16, 22, 14, '#464056')
    line(6, 16, 16, '#71627a')
  }
  if ([1, 4, 6].includes(a.cut)) {
    round(4, 8, 20, 20, ink)
    round(5, 9, 18, 18, low)
    for (let x of [6, 21]) r(x, 18, 1, 7, hair)
  }
  if (a.cut === 1 || a.cut === 4) {
    const x = a.cut === 4 ? 10 : 17
    round(x, 0, 8, 8, ink)
    round(x + 1, 1, 6, 6, hair)
    line(x + 2, 1, 4, mid)
    line(x + 2, 2, 2, high)
  }
  // Shoes and trousers sit below the desktop.
  if (!seated)
    for (let x of [7, 15]) {
      group = x < 14 ? 'left' : 'right'
      border(x, 31, 6, 8, '#3f405e')
      line(x + 1, 36, 4, '#787595')
      border(x - 1, 37, 8, 4, low)
      line(x, 39, 6, white)
    }
  group = 'body'
  // Base shirt and a choice of jacket, overalls, knitwear or lanyard.
  round(4, 22, 20, 12, ink)
  round(5, 23, 18, 10, deep)
  r(7, 23, 14, 9, cloth)
  line(7, 23, 14, light)
  border(10, 20, 8, 6, deep)
  line(11, 24, 6, light)
  line(12, 23, 4, shade)
  switch (a.outfit) {
    case 0:
      r(11, 26, 6, 6, white)
      r(10, 26, 1, 6, deep)
      r(17, 26, 1, 6, deep)
      line(8, 25, 3, light)
      line(17, 25, 3, light)
      break
    case 1:
      for (let y of [26, 29]) line(8, y, 12, light)
      break
    case 2:
      r(9, 24, 2, 8, low)
      r(17, 24, 2, 8, low)
      r(9, 28, 10, 4, deep)
      line(11, 29, 6, cloth)
      for (let x of [10, 17]) r(x, 27, 1, 1, white)
      break
    case 3:
      r(9, 25, 10, 7, white)
      r(12, 25, 4, 2, cloth)
      r(13, 27, 2, 4, deep)
      break
    case 4:
      r(13, 25, 2, 7, deep)
      line(8, 26, 4, light)
      line(16, 26, 4, light)
      r(16, 28, 3, 2, white)
      break
    case 5:
      line(9, 29, 10, deep)
      r(11, 25, 1, 3, white)
      r(16, 25, 1, 3, white)
      line(10, 30, 8, light)
      break
    default:
      r(9, 26, 10, 4, light)
      line(10, 27, 8, cloth)
      line(10, 29, 8, deep)
  }
  for (let x of [4, 18]) {
    border(x, 25, 6, 7, deep)
    r(x + 1, 25, 4, 4, cloth)
    line(x + 1, 25, 4, light)
    line(x + 1, 29, 4, light)
    group = x === 4 ? 'handL' : 'handR'
    const wrist = seated ? x + (x === 4 ? 3 : -3) : x
    border(wrist, 30, 6, 5, shade)
    r(wrist + 1, 31, 4, 2, skin)
    line(wrist + 1, 31, 2, shine)
    group = 'body'
  }
  group = 'face'
  // Rounded face with one-pixel eyebrows, cheeks and a shaded jaw.
  for (let x of [3, 21]) {
    border(x, 15, 4, 5, shade)
    line(x + 1, 16, 2, skin)
  }
  round(5, 6, 18, 17, ink)
  round(6, 7, 16, 15, shade)
  round(7, 8, 14, 13, skin)
  r(9, 20, 10, 2, skin)
  line(10, 21, 8, shine)
  for (let x of [9, 17]) {
    line(x - 1, 13, 3, low)
    if (a.eyes === 0) {
      line(x - 1, 16, 3, ink)
      r(x, 15, 1, 1, ink)
    } else {
      r(x, 15, 1, 2, ink)
      if (a.eyes === 2) r(x + 1, 16, 1, 1, low)
    }
    line(x - 1, 18, 3, blush)
  }
  line(13, 17, 2, shade)
  if (a.beard === 1 || a.beard === 2) {
    line(7, 19, 2, hair)
    line(19, 19, 2, hair)
    line(8, 20, 12, hair)
    line(9, 21, 10, low)
    line(11, 18, 6, hair)
  }
  if (a.mouth === 0) {
    line(12, 19, 4, ink)
    line(13, 20, 2, blush)
  } else if (a.mouth === 1) {
    line(11, 19, 6, low)
    line(12, 20, 4, low)
    line(12, 19, 4, white)
  } else {
    line(12, 20, 4, low)
    line(11, 19, 1, low)
    line(16, 19, 1, low)
  }
  // Hair uses independent shape and color seeds.
  round(4, 4, 20, 9, ink)
  round(5, 5, 18, 7, hair)
  line(7, 5, 14, mid)
  line(6, 6, 8, mid)
  line(7, 6, 3, high)
  line(7, 11, 14, low)
  for (let x of [5, 21]) {
    r(x, 10, 2, 5, low)
    r(x, 10, 1, 3, hair)
  }
  if (a.cut === 0 || a.cut === 6) {
    for (let x of [6, 10, 15, 19]) {
      round(x, 3, 4, 4, ink)
      line(x + 1, 4, 2, mid)
      line(x, 5, 4, hair)
    }
    for (let x of [7, 11, 16]) {
      line(x, 11, 3, hair)
      line(x, 12, 2, low)
    }
  } else if (a.cut === 2) {
    line(7, 3, 6, ink)
    line(8, 4, 5, mid)
    line(13, 4, 4, ink)
    for (let j = 0; j < 4; j++) line(8 + j, 7 + j, 8, mid)
    line(15, 11, 4, hair)
    line(16, 12, 2, low)
  } else if (a.cut === 3) {
    for (let x of [6, 11, 16]) {
      border(x, 4, 6, 8, hair)
      line(x + 1, 5, 4, high)
      line(x + 1, 6, 4, mid)
    }
  } else if (a.cut === 5 || a.cut === 8) {
    line(7, 11, 14, shade)
    line(9, 10, 10, low)
    line(8, 9, 12, hair)
    line(18, 6, 2, high)
    line(19, 7, 2, mid)
  } else {
    for (let k = 0; k < 4; k++) line(7 + k, 7 + k, 7, mid)
    line(8, 11, 5, hair)
    line(9, 12, 2, low)
  }
  if (a.glasses < 2) {
    for (let x of [7, 15]) {
      line(x, 14, 6, ink)
      line(x + 1, 18, 4, ink)
      r(x, 15, 1, 3, ink)
      r(x + 5, 15, 1, 3, ink)
      line(x + 1, 15, 1, white)
      line(x + 3, 17, 2, a.glasses ? '#fff5ce' : shade)
    }
    line(13, 15, 2, ink)
  }
  const hat = a.gear === 0 || a.gear === 1
  if (hat) {
    round(4, 3, 20, 9, ink)
    round(5, 4, 18, 7, cloth)
    line(7, 4, 14, light)
    line(6, 5, 5, light)
    border(4, 8, 20, 5, deep)
    r(5, 9, 18, 2, light)
    for (let x = 6; x < 21; x += 3) line(x, 10, 1, deep)
    r(18, 9, 3, 3, white)
    line(19, 10, 1, cloth)
    if (a.gear === 1) {
      round(11, 0, 6, 5, ink)
      r(12, 1, 4, 3, cloth)
      line(13, 1, 2, light)
    }
  } else if (a.gear === 2 || a.gear === 3) {
    line(8, 3, 12, ink)
    line(8, 4, 12, light)
    line(6, 5, 2, deep)
    line(20, 5, 2, deep)
    for (let x of [3, 23]) {
      r(x, 7, 2, 9, ink)
      r(x, 8, 1, 6, deep)
      border(x - 1, 12, 4, 8, deep)
      r(x, 13, 1, 5, light)
    }
  } else if (a.gear === 4) {
    border(5, 5, 18, 6, cloth)
    line(6, 6, 16, light)
    border(3, 9, 18, 4, deep)
    line(4, 10, 15, cloth)
    r(10, 7, 3, 2, white)
  } else if (a.ear === 1) {
    line(4, 18, 1, 2, '#ffce69')
    line(23, 18, 1, 2, '#ffce69')
  }
  const groups = {}
  for (const [index, [color, part]] of pixels) {
    const k = part + color
    groups[k] ??= { part, color, path: '' }
    groups[k].path += 'M' + (index % 32) + ' ' + Math.floor(index / 32) + 'h1v1h-1z'
  }
  return Object.values(groups)
}
export const Sprite = React.memo(function Sprite({
  provider = 'Other',
  seed = 0,
  seated = false,
  moving = false,
  portrait = false,
  flip = false,
  children,
}) {
  const paths = React.useMemo(() => drawCharacter(provider, seed, seated), [provider, seed, seated])
  const skin = skinTones[traits(seed).skin][0]
  const layer = (head) =>
    paths.map(
      ({ part, color, path }) =>
        (part === 'face') === head && <path key={part + color} className={part} fill={color} d={path} />,
    )
  return (
    <svg
      className={'sprite ' + (seated && moving ? 'sitting ' : '') + (!seated && moving ? 'walking' : '')}
      viewBox={portrait ? '0 0 28 28' : seated ? '0 0 28 35' : '0 0 28 41'}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g transform={flip ? 'translate(28 0) scale(-1 1)' : undefined}>
        {layer(false)}
        <g className="head">
          {layer(true)}
          <g className="eyelids">
            <path fill={skin} d="M8 15H11V17H8ZM16 15H19V17H16Z" />
            <path fill="#201c32" d="M8 16H11V17H8ZM16 16H19V17H16Z" />
          </g>
        </g>
        {children}
      </g>
    </svg>
  )
})
