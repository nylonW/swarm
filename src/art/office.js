import { paint, skyline, hash } from './pixels'
export const roomHeight = (tall) => (tall ? 185 : 119)
export const deskY = (slot) => (slot < 2 ? 78 : 144)
export const mirrored = (agent) => agent && hash(agent.id + 'layout') % 3 === 0
function plant({ box, frame }, x, y) {
  frame(x - 4, y - 6, 9, 7, '#b76750')
  box(x - 3, y - 5, 7, 1, '#ffb573')
  box(x, y - 17, 1, 11, '#43957c')
  for (let j = 0; j < 3; j++) {
    box(x - 4, y - 15 + j * 3, 4, 2, '#519c7c')
    box(x - 4, y - 16 + j * 3, 2, 1, '#a0d776')
    box(x + 1, y - 17 + j * 3, 4, 2, '#38756e')
    box(x + 3, y - 18 + j * 3, 2, 1, '#73bc76')
  }
}
function desk(p, x, y, status) {
  const { box, frame, bevel, glow, rand } = p
  const c = status === 'Review' ? '#ffcd68' : status === 'Question' ? '#ff9877' : '#63e1bc'
  // More of the seat and desk top is visible from above.
  frame(x - 23, y - 38, 24, 28, '#393349')
  bevel(x - 22, y - 38, 22, 10, '#534867', '#82718d', '#33283e')
  box(x - 20, y - 35, 18, 2, '#76668b')
  box(x - 34, y + 5, 70, 7, '#24203899')
  box(x - 36, y + 1, 72, 8, '#29213552')
  for (let a of [-32, 18]) {
    bevel(x + a, y, 15, 10, '#924b46', '#eb9059', '#452d3b')
    box(x + a + 1, y + 5, 13, 1, '#4c3241')
    box(x + a + 4, y + 3, 7, 1, '#ffc386')
    box(x + a + 4, y + 7, 7, 1, '#ffc386')
  }
  frame(x - 18, y, 36, 8, '#423045')
  box(x - 17, y + 2, 34, 2, '#2d233c')
  for (let dx of [-16, -9]) {
    frame(x + dx, y + 2, 6, 9, '#565369')
    frame(x + dx - 1, y + 8, 8, 4, '#423751')
    box(x + dx, y + 10, 6, 1, '#e1b58d')
  }
  bevel(x - 35, y - 19, 70, 22, '#c27a54', '#ffdc91', '#6f3c41')
  box(x - 34, y - 17, 68, 17, '#f1ae76')
  for (let k = 0; k < 4; k++) {
    box(x - 34, y - 17 + k * 4, 68, 1, '#9753394d')
    box(x - 34, y - 16 + k * 4, 68, 1, '#ffe0a34d')
  }
  box(x - 34, y - 1, 68, 1, '#ffde98')
  box(x - 33, y - 6, 66, 2, '#e2986e')
  for (let k = 0; k < 8; k++) box(x - 32 + rand(58), y - 3 + rand(3), 5, 1, '#b9684b55')
  p.ctx.save()
  p.ctx.translate(0, -5)
  frame(x + 11, y - 10, 8, 5, '#616177')
  frame(x + 5, y - 7, 20, 3, '#69607a')
  bevel(x + 1, y - 29, 30, 22, '#4c5369', '#9693aa', '#31243a')
  frame(x + 3, y - 26, 26, 17, '#19374c')
  box(x + 3, y - 28, 10, 1, '#ffd895')
  for (let j = 0; j < 3; j++) box(x + 23 + j * 2, y - 28, 1, 1, '#b6ede9')
  p.ctx.save()
  if (p.ctx.getTransform().a < 0) {
    p.ctx.translate(2 * x + 32, 0)
    p.ctx.scale(-1, 1)
  }
  const style = rand(5)
  if (status) {
    if (style === 1) {
      box(x + 5, y - 24, 22, 13, '#ffd3a0')
      for (let i = 0; i < 2; i++)
        for (let k = 0; k < 4; k++)
          box(x + 6 + i * 11, y - 23 + k * 3, rand(3) + 6, 1, k % 2 ? '#b47761' : '#63617a')
      box(x + 15, y - 24, 1, 13, '#b7806d')
    } else if (style === 4) {
      box(x + 4, y - 25, 24, 15, '#796293')
      box(x + 4, y - 17, 24, 7, '#eca48a')
      box(x + 10, y - 21, 4, 4, '#fff6bb')
      for (let k = 0; k < 15; k++) {
        const a = Math.abs(7 - k)
        box(x + 6 + k, y - 19 + a, 1, 10 - a, '#36374f')
      }
    } else if (style === 2) {
      for (let j = 0; j < 6; j++) {
        const h = rand(9) + 3
        box(x + 5 + j * 3, y - 11 - h, 2, h, j === 2 ? '#ffc487' : c)
      }
    } else {
      for (let k = 0; k < 5; k++) {
        box(x + 5, y - 24 + k * 3, 1, 1, '#8188b3')
        box(x + 8 + rand(2), y - 24 + k * 3, rand(7) + 3, 1, k % 3 ? c : '#f9a47d')
      }
    }
    if (status !== 'Question' && style !== 1) {
      frame(x + 17, y - 21, 12, 11, '#1c4353')
      for (let k = 0; k < 3; k++) box(x + 19 + k, y - 16 + k, 2, 2, c)
      for (let k = 0; k < 6; k++) box(x + 22 + k, y - 14 - k, 1, 3, c)
    } else if (status === 'Question') {
      frame(x + 21, y - 20, 7, 10, '#203346')
      box(x + 24, y - 19, 1, 5, c)
      box(x + 24, y - 13, 1, 1, c)
    }
    glow(x + 16, y - 14, 13, '#43bcff22')
  }
  p.ctx.restore()
  p.ctx.restore()
  // Keys, coffee, notes and stationery.
  bevel(x - 23, y - 9, 22, 9, '#cfbda9', '#fff0bc', '#6f6472')
  for (let k = 0; k < 9; k++) {
    box(x - 21 + k * 2, y - 4, 1, 1, '#605165')
    if (k < 3 || k > 6) box(x - 21 + k * 2, y - 3, 1, 1, '#605165')
  }
  for (let k = 0; k < 9; k++) box(x - 21 + k * 2, y - 6, 1, 1, '#605165')
  frame(x, y - 5, 4, 5, '#ffe0b0')
  box(x + 5, y - 4, 13, 3, '#fff1c8')
  box(x + 6, y - 3, 8, 1, '#8e7481')
  if (rand(2)) {
    frame(x + 25, y - 10, 8, 8, '#e4b079')
    box(x + 27, y - 16, 3, 7, '#79bb66')
    box(x + 24, y - 13, 9, 3, '#457f64')
    box(x + 30, y - 15, 3, 3, '#a8c976')
  } else {
    frame(x + 24, y - 10, 8, 8, '#796997')
    box(x + 26, y - 15, 1, 7, '#e69b4a')
    box(x + 28, y - 14, 1, 6, '#77c5c6')
    box(x + 30, y - 17, 1, 9, '#fed68d')
  }
  if (!rand(3)) {
    frame(x + 25, y - 32, 7, 6, '#ffcf6e')
    box(x + 27, y - 30, 3, 1, '#a7634e')
  }
}
function sofa(p, x, y) {
  const { box, bevel, frame, glow } = p
  frame(x - 27, y - 9, 55, 22, '#774557')
  frame(x - 25, y - 7, 51, 18, '#af6260', '#e69970')
  for (let k of [-17, 15]) box(x + k, y + 3, 4, 6, '#33243c')
  bevel(x - 21, y - 20, 44, 26, '#265b63', '#a7d69e', '#1c3248')
  bevel(x - 18, y - 18, 38, 12, '#52998a', '#7fbaa1', '#304e5f')
  for (let k of [-17, 1]) bevel(x + k, y - 7, 18, 8, '#76ac90', '#a3c893', '#336063')
  for (let k of [-21, 18]) bevel(x + k, y - 10, 6, 14, '#448577', '#8ac09a', '#2c444d')
  frame(x - 15, y - 13, 8, 9, '#ffb667')
  // A cat asleep on the cushion.
  frame(x - 1, y - 12, 14, 7, '#e7b784')
  box(x - 3, y - 12, 7, 5, '#ffcf96')
  box(x - 3, y - 14, 2, 2, '#ffcf96')
  box(x + 2, y - 14, 2, 2, '#ffcf96')
  box(x - 2, y - 10, 1, 1, '#493044')
  box(x + 1, y - 10, 1, 1, '#493044')
  box(x + 7, y - 12, 2, 3, '#bd8063')
  box(x + 10, y - 12, 1, 3, '#bd8063')
  plant(p, x + 29, y + 2)
  box(x - 26, y - 23, 2, 21, '#413046')
  box(x - 29, y - 2, 8, 2, '#282339')
  box(x - 31, y - 27, 12, 6, '#ffb15e')
  box(x - 29, y - 29, 8, 3, '#ffe09b')
  box(x - 32, y - 22, 14, 2, '#ffe9a8')
  glow(x - 25, y - 21, 20, '#ffb1514a')
}
export function drawRoom(canvas, seed, slots, marketing) {
  const p = paint(canvas, seed)
  const { box, frame, bevel, rand, glow, ctx } = p
  const h = canvas.height
  frame(0, 0, 180, h, '#393b54')
  for (let y = 3; y < h - 2; y += 11)
    for (let x = 3 - (y % 22 > 11 ? 10 : 0); x < 178; x += 20) {
      box(x, y, 19, 10, ['#4a465e', '#4c4a65', '#48485f', '#50485f'][rand(4)])
      box(x, y, 19, 1, '#ffffff0d')
    }
  if (hash(seed + 'hue') % 2 === 0) box(0, 1, 180, h - 2, '#bf84661a')
  ctx.save()
  ctx.translate(0, 6)
  ctx.scale(1, 0.87)
  box(0, 0, 180, 31, '#28283f')
  bevel(2, 1, 176, 27, '#494563', '#928295', '#3e354e')
  frame(48, 2, 84, 24, '#675973')
  skyline(p, 50, 3, 80, 21)
  for (let j = 0; j < 12; j++) box(50 + rand(79), 3 + rand(8), 1, 1, '#ffded580')
  for (let x = 50; x < 130; x += 20) box(x, 3, 1, 21, '#443451')
  box(50, 5, 80, 2, '#46395e')
  box(47, 25, 86, 1, '#d18b70')
  for (let x = 54; x < 135; x += 13)
    for (let y = 0; y < 51; y++)
      box(x - Math.floor(y * 0.43), y + 28, 7, 1, 'rgba(255,187,154,' + (0.13 - y * 0.0025) + ')')
  const book = rand(2) ? 17 : 136,
    board = book === 17 ? 136 : 16
  bevel(book, 4, 27, 23, '#30253c', '#bf815d', '#704150')
  for (let j = 0; j < 3; j++) {
    for (let k = 0; k < 7; k++)
      box(
        book + 2 + k * 3,
        7 + j * 6,
        2,
        4 - rand(2),
        ['#f5a46f', '#d97965', '#83c5b8', '#d8bc89', '#79739b'][rand(5)],
      )
    box(book + 1, 11 + j * 6, 25, 1, '#995b4f')
  }
  frame(board, 5, 27, 18, '#bc7a56')
  frame(board + 2, 7, 23, 14, '#53455a')
  for (let i = 0; i < 5; i++)
    box(board + 3 + rand(15), 8 + rand(7), 5, 5, ['#f2b96e', '#ffe7b0', '#80cbb2'][rand(3)])
  if (!marketing) {
    frame(board + 2, 7, 12, 14, '#282341')
    const art = hash(seed) % 3
    if (art === 0) {
      box(board + 5, 10, 6, 6, '#83decb')
      box(board + 7, 9, 2, 10, '#4eafaf')
      box(board + 6, 11, 1, 1, '#2f3445')
    }
    if (art === 1) {
      box(board + 4, 11, 8, 1, '#ffbd89')
      box(board + 7, 9, 2, 9, '#ffbd89')
      box(board + 5, 14, 6, 2, '#ffbd89')
    }
    if (art === 2) {
      box(board + 6, 10, 5, 1, '#f69ac2')
      box(board + 6, 10, 1, 7, '#f69ac2')
      box(board + 4, 15, 3, 2, '#f69ac2')
      box(board + 10, 10, 1, 5, '#f69ac2')
      box(board + 8, 14, 3, 2, '#f69ac2')
    }
    if (hash(seed + 'book') % 3 === 0) {
      box(book - 1, 4, 30, 23, '#685c75')
      frame(book + 2, 6, 9, 10, '#74adce')
      box(book + 4, 8, 2, 2, '#c2faff')
      bevel(book + 1, 15, 11, 14, '#b3b0bb', '#ffe6ce', '#656581')
      frame(book + 3, 18, 7, 6, '#585374')
      box(book + 4, 19, 2, 2, '#709bed')
      box(book + 7, 19, 2, 2, '#dc8972')
      p.dot(book + 20, 10, 6, '#36283e')
      p.dot(book + 20, 10, 5, '#ffdeae')
      box(book + 20, 7, 1, 4, '#3b344b')
      box(book + 18, 10, 3, 1, '#3b344b')
    }
  }
  if (marketing) {
    frame(board - 1, 4, 30, 20, '#203044')
    for (let j = 0; j < 5; j++)
      box(board + 2 + j * 5, 18 - j * 2, 3, 4 + j * 2, j === 4 ? '#ffd383' : '#58cca7')
    frame(book, 3, 26, 22, '#734f88')
    box(book + 3, 6, 20, 16, '#e68884')
    box(book + 6, 10, 14, 10, '#b25577')
    for (let k = 0; k < 6; k++) box(book + 10 + k, 9 + k, 1, 11 - k * 2, '#fff0bd')
  }
  plant(p, 10, 27)
  plant(p, 170, 27)
  glow(89, 25, 46, '#ff99631f')
  ctx.restore()
  // The cutaway drops from the full rear wall to a shallow, translucent
  // divider. The front opening and walkway stay clear of furniture.
  for (const x of [0, 177]) {
    bevel(x, 0, 3, 33, '#564963', '#aa96a4', '#272438')
    for (let i = 0; i < 10; i++)
      box(x === 0 ? i : 179 - i, 32, 1, h - 55, 'rgba(19,15,37,' + (10 - i) * 0.024 + ')')
  }
  // Shared ceiling beam and an uninterrupted tiled walkway at each level.
  bevel(0, 0, 180, 7, '#3b344f', '#827290', '#17172d')
  for (let x of [13, 146]) {
    box(x, 4, 22, 3, '#211d34')
    box(x + 2, 5, 18, 2, '#ffd09a')
    glow(x + 10, 7, 18, '#ffb16a3b')
  }
  box(0, h - 20, 180, 17, '#414057')
  for (let i = 0; i < 180; i += 15) {
    box(i, h - 19, 14, 7, '#524e66')
    box(i, h - 11, 14, 7, '#494961')
    box(i, h - 19, 14, 1, '#a39caa50')
  }
  for (let x of [0, 175]) {
    box(x, h - 25, 5, 6, '#211d34')
    box(x + 1, h - 24, 3, 3, '#e1a775')
  }
  box(0, h - 4, 180, 4, '#252137')
  box(0, h - 4, 180, 1, '#83738a')
  for (let j = 0; j < 7; j++) box(10 + j * 26, h - 3, 18, 1, '#4c435c')
  box(78, h - 3, 23, 1, '#be9e96')
  for (let x of [0, 176]) {
    box(x, 32, 4, h - 53, '#bfafcf39')
    box(x + 1, 32, 1, h - 55, '#fff1c573')
    for (let y = 32; y < h - 36; y += 23) box(x, y, 4, 2, '#d0b9cf66')
  }
  for (let x of [3, 110]) {
    box(x, h - 30, 67, 10, '#aea8d124')
    box(x, h - 30, 67, 2, '#d5c6e268')
    box(x, h - 20, 67, 1, '#211d37a0')
    for (let j = 0; j <= 64; j += 32) box(x + j, h - 30, 2, 10, '#b4a1bf69')
  }
  for (let j = 0; j < slots.length; j++) {
    const x = j % 2 ? 132 : 48,
      y = deskY(j)
    if (!slots[j] && j % 2) sofa(p, x, y)
    else {
      ctx.save()
      if (mirrored(slots[j])) {
        ctx.translate(2 * x, 0)
        ctx.scale(-1, 1)
      }
      desk(p, x, y, slots[j]?.status)
      ctx.restore()
    }
  }
}
// Stair treads stretch away from the viewer. The near balusters sit along
// their front edge, with the handrail rising left above the stepped stringer.
function flight(p, y, reverse = false) {
  const { ctx, box, frame, rand } = p
  const dark = '#472c32',
    wood = '#b66d49'
  ctx.save()
  ctx.translate(reverse ? 108 : 0, y)
  if (reverse) ctx.scale(-1, 1)
  for (let j = 0; j < 10; j++) {
    const x = j * 8,
      top = j * 4
    box(x, top + 9, 8, 31, '#41293944')
    frame(x - 1, top, 10, 31, dark, dark)
    box(x, top + 1, 8, 27, j % 2 ? '#ca8659' : '#d18a60')
    box(x, top + 1, 1, 27, '#f8bc79')
    box(x + 7, top + 1, 1, 27, '#a85e42')
    for (let k = 0; k < 4; k++)
      box(x + 2 + rand(5), top + 2 + rand(21), 1, rand(5) + 2, k % 2 ? '#ae6348' : '#e5a56c')
    box(x, top + 27, 8, 3, '#894431')
    box(x - 1, top + 27, 9, 1, wood)
    const post = x + 5
    box(post, top - 12, 3, 19, '#382934')
    box(post + 1, top - 11, 1, 17, '#7f5240')
    box(post - 1, top + 5, 4, 2, '#66452f')
  }
  for (let x = 0; x < 82; x++) {
    const top = Math.floor(x / 2) - 14
    box(x, top, 1, 5, dark)
    box(x, top + 1, 1, 1, '#ffc386')
    box(x, top + 2, 1, 2, wood)
  }
  frame(76, 24, 5, 21, '#77412e', dark)
  frame(75, 23, 7, 5, '#c78150', dark)
  box(76, 24, 5, 1, '#ffe095')
  ctx.restore()
}

export function stairs(canvas, index) {
  const p = paint(canvas, 'stairs' + index)
  const { box, frame, bevel, dot, glow } = p
  const h = canvas.height
  const ink = '#493041',
    trim = '#996146'
  // Plaster, vertical paneling and a sage tiled landing.
  box(0, 0, 108, h, '#efd5ae')
  for (let x = 0; x < 108; x += 9) {
    box(x, 6, 1, 46, '#cea889')
    box(x + 1, 6, 1, 46, '#ffe8bf')
  }
  bevel(0, 0, 108, 7, '#47384a', '#9c7d79', '#32273c')
  box(0, 48, 108, 4, trim)
  box(0, 49, 108, 1, '#ffde95')
  box(0, 52, 108, h - 52, '#bfd0ad')
  for (let y = 53; y < h - 4; y += 14) for (let x = 0; x < 108; x += 15) box(x, y, 14, 13, '#819687')
  box(0, 52, 108, 3, '#36273c42')
  // Arched wooden door and the window with an ochre curtain.
  for (let x = 0; x < 22; x++) {
    const top = 25 - Math.round(Math.sqrt(121 - (x - 11) ** 2))
    box(82 + x, top, 1, 52 - top, ink)
    if (x > 0 && x < 21) box(82 + x, top + 2, 1, 48 - top, x % 5 ? '#bc7752' : '#96553c')
  }
  for (let y of [32, 43]) box(85, y, 16, 1, trim)
  frame(84, 34, 4, 7, '#83503b', ink)
  box(85, 36, 2, 2, '#ffd57f')
  frame(38, 12, 25, 38, '#f9d99b', trim)
  for (let x = 40; x <= 56; x += 6)
    for (let y = 15; y < 45; y += 8) {
      box(x, y, 5, 7, '#fff5cd')
      box(x + 1, y + 1, 4, 6, '#a5c5b0')
      box(x + 2, y + 2, 3, 5, '#dce4ad')
    }
  bevel(33, 11, 32, 3, '#d9965b', '#ffe4a8', trim)
  box(34, 13, 7, 36, '#d09356')
  box(35, 13, 1, 34, '#ffda88')
  box(38, 14, 1, 36, '#a67046')
  box(34, 32, 7, 2, trim)
  box(33, 48, 31, 2, '#fff2c4')
  // Flowers and a small side table beside the door.
  for (let x of [66, 77]) box(x, 47, 2, 9, trim)
  bevel(64, 44, 17, 5, '#c08056', '#ffe5bb', trim)
  frame(70, 38, 5, 7, '#fff3c4', trim)
  box(67, 37, 11, 2, '#387254')
  for (const [x, y] of [
    [69, 36],
    [72, 33],
    [75, 36],
  ]) {
    dot(x, y, 2, '#b34f69')
    box(x - 1, y - 1, 3, 2, '#fba0ab')
  }
  glow(49, 33, 27, '#ffb35a37')
  const tall = h > roomHeight(false)
  if (tall) flight(p, 23, true)
  flight(p, h - 91)
  // The shared hall continues into the neighboring rooms.
  box(0, h - 20, 108, 16, '#414057')
  for (let x = 3; x < 108; x += 15) {
    box(x, h - 19, 14, 7, '#524e66')
    box(x, h - 11, 14, 7, '#494961')
  }
  bevel(0, h - 5, 108, 5, '#4b435c', '#827290')
}
