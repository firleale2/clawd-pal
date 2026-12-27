import { arc, at, box, C, clamp, ease, GROUND, hash, wave } from './art'
import { byFeet, steady } from './cast'
import type { Actor } from './cast'
import { book, bubble, cushion, keyboard, magnifier, monitor, mug, pile, podium, sea, sign, suitcase, surfboard, swell, thought, typewriter } from './props'
import type { Screen } from './props'

/** What an act may ask of the stage: letting something small fly, and what is known of how things are going. */
export type Set = {
  emit: (kind: string, x: number, y: number, ink: string, more?: { vx?: number; vy?: number; g?: number; life?: number }) => void
  /** How far what he works with has come up, from 0 to 1. */
  level: number
  /** Which way his desk is being knocked, and for how much longer. */
  knock: number
  isBig: boolean
  hasMinis: boolean
  mood: number
}
/** Something he works at: what it takes, where he stands for it, and how he goes about it. */
export type Scene = { set: string; home: number; act: (a: Actor, s: Set) => void }

const sunk = (s: Set): number => (1 - s.level) * 70
const desk = (screen: Screen) => (a: Actor, s: Set, t: number): void => { a.back.push(() => at(101, GROUND + sunk(s), 1, () => monitor(screen, t, s.knock))) }
const taps = (a: Actor, s: Set, speed: number, force: number): void => {
  const t = a.since
  const l = -10 + Math.floor(hash(Math.floor(t / 8)) * 3) * 4
  const r = 6 + Math.floor(hash(Math.floor(t / 8) + 50) * 4) * 4
  const down = (n: number): number => Math.max(0, Math.sin((n / speed) * Math.PI * 2)) * force
  a.hand('l', l, -12 - down(t)); a.hand('r', r, -12 - down(t + speed / 2))
  a.want.tall -= Math.abs(Math.sin((t / speed) * Math.PI * 2)) * 0.03
  a.want.turn = 5; a.want.lean += 1.5
  a.held = steady(a, () => at(0, sunk(s), 1, () => keyboard(t, l, r)))
}

const command: Scene['act'] = (a, s) => {
  const t = a.since
  desk('command')(a, s, t); taps(a, s, 7, 7)
  a.want.lookX = 1.5; a.want.brow = 0.35
  // Now and then he hits enter as if it were a big red button.
  const m = t % 120
  if (m > 92 && m < 112) { a.hand('r', 22, m < 102 ? -44 : -11); a.want.lean += m < 102 ? -4 : 5; a.want.brow = 0.8; a.mouth = m < 102 ? 'oh' : 'grin' }
  if (m === 104) { s.knock = 3; for (let i = 0; i < 4; i++) s.emit('dust', a.x + 24, GROUND - 8, i % 2 ? C.gold : C.paper, { vx: (i - 1.5) * 0.9, vy: -1.6 }) }
}
const code: Scene['act'] = (a, s) => {
  const t = a.since
  desk('code')(a, s, t)
  const m = t % 96
  if (m < 42) { taps(a, s, 14, 2); a.want.lookX = 3; a.want.lookY = -1; if (m > 12 && m < 36) { a.want.brow = 0.5; a.mouth = 'flat' } } else if (m < 78) { taps(a, s, 7, 5); a.want.lookX = 3; a.want.lookY = -1; a.mouth = 'cat' } else { taps(a, s, 20, 1); a.hand('r', 30, -34); a.eyes = 'happy'; a.mouth = 'smile'; a.want.blush = 0.7; a.want.lean -= 2 }
  if (m === 80) s.emit('star', 118, GROUND - 56, C.gold, { vy: -0.5 })
}
const think: Scene['act'] = (a, s) => {
  const t = a.since
  desk('think')(a, s, t)
  a.held = steady(a, () => { at(0, sunk(s), 1, () => keyboard(9, 99, 99)) })
  a.want.turn = 4; a.want.lean = -3 + wave(t, 90) * 2
  a.want.lookX = 2 + wave(t, 110) * 2; a.want.lookY = -2
  a.hand('r', 6, -19 - Math.max(0, wave(t, 16)) * 1.5); a.hand('l', -4, -14)
  if (t % 150 > 110) { a.want.lid = 0.55; a.want.lean += 3 }
  if (t > 25) a.front.push(() => at(a.x - 24, GROUND - 58 + wave(t, 60) * 1.2, 1, () => bubble(24, 14, false, () => { for (let i = 0; i < 3; i++) box(-7 + i * 6, -1 - arc((t + 60 - i * 5) % 30, 0, 14) * 3, 3, 3, C.slate) })))
}
const ponder: Scene['act'] = a => {
  const t = a.since
  a.want.turn = 3; a.want.lookX = 2; a.want.lookY = -2.5; a.want.lean = wave(t, 80) * 2
  a.hand('r', 7, -19); a.hand('l', -3, -14)
  // Tap, tap goes his foot.
  a.want.stride = t % 60 < 30 ? 0.5 : 0; a.want.step = Math.floor(t / 8) % 2 ? 1.5 : 0
  const m = t % 280
  if (m > 254) { a.want.big = 1.5; a.mouth = 'oh'; a.hand('r', 27, -50); a.want.tall = 1.06; a.want.lookY = -3 }
  const open = ease(t, 4, 14)
  if (open > 0.3) a.front.push(() => at(a.x + 38, GROUND - 56 + wave(t, 70) * 1.5, 1, () => bubble(26 * open, 18 * open, true, () => { if (open > 0.9) thought(t) })))
}
const reads: Scene['act'] = (a, s) => {
  const t = a.since
  const m = t % 100
  a.back.push(() => at(104, GROUND + sunk(s), 1, () => pile(1 + (Math.floor(t / 130) % 5))))
  a.want.sit = 1; a.want.lookY = 2.5; a.want.lookX = -3 + ((t % 24) / 24) * 6; a.want.lean = wave(t, 120) * 1.5
  a.hand('both', 18, -11)
  if (m > 78 && m < 90) a.hand('r', 10 - (m - 78) * 1.5, -14)
  const mood = Math.floor(t / 100) % 3
  if (m > 30 && m < 62) { if (mood === 1) { a.want.big = 1.8; a.mouth = 'oh'; a.want.lookX = 0 } if (mood === 2) { a.eyes = 'happy'; a.mouth = 'grin'; a.want.up = Math.abs(wave(t, 8)) * 1.5; a.want.blush = 0.6 } }
  a.held = () => book(t)
}
const search: Scene['act'] = (a, s) => {
  const t = a.since
  const m = t % 150
  const isFound = m > 118
  if (!isFound) a.go(64 + Math.sin(t / 38) * 34, 1.5)
  const side = a.want.turn >= 0 ? 1 : -1
  a.want.lean += side * 3; a.want.lookY = 1.5; a.want.lookX = side * 1.5; a.want.lid = 0.9
  if (isFound) { a.want.big = 2; a.mouth = 'grin'; a.want.blush = 0.6; a.hop(122, 134, 7) }
  if (m === 119) { s.emit('bang', a.x + 26, GROUND - 58, C.gold, { vy: -0.4, life: 24 }); s.emit('star', a.x - 24, GROUND - 46, C.gold, { vy: -0.6 }) }
  const [gx, gy] = isFound ? [27, -46] : [side * 15, -27 + wave(t, 26) * 2]
  a.hand(isFound || side > 0 ? 'r' : 'l', gx, gy + 17)
  a.held = () => at(gx, gy, 1, () => { magnifier(); if (!isFound) { box(-4, -5, 8, 10, C.ink); box(-5, -4, 10, 8, C.ink); box(-3, -4, 4, 4, C.white); box(2, 2, 2, 2, C.sky) } else box(-4, -5, 3, 5, C.white) })
}
const surf: Scene['act'] = (a, s) => {
  const t = a.since
  const x = 58 + Math.sin(t / 46) * 20
  a.go(x, 1.3)
  a.want.stride = 0
  const jump = arc(t % 170, 120, 146)
  const slope = swell(a.x + 14, t) - swell(a.x - 14, t)
  a.want.up = (swell(a.x, t) * s.level) + 1 + jump * 24
  a.want.lean = clamp(-slope, -5, 5) + wave(t, 34) * 3; a.want.turn = 5; a.want.lookX = 1
  a.hand('r', 26 + wave(t, 30) * 2, -28 + wave(t, 34) * 9); a.hand('l', -26, -28 - wave(t, 34) * 9)
  a.mouth = jump > 0 ? 'grin' : 'smile'
  if (jump > 0) { a.hand('both', 26, -46); a.eyes = 'happy'; a.want.blush = 0.7 }
  if (t % 170 === 147) for (let i = 0; i < 8; i++) s.emit('drop', a.x + (i - 3.5) * 7, GROUND - 18, i % 2 ? C.sky : C.white, { vx: (i - 3.5) * 0.4, vy: -2.2, g: 0.16, life: 26 })
  if (t % 5 === 0) s.emit('dust', a.x - 26, GROUND - a.pose.up - 2, C.white, { vx: -0.9, vy: -0.8, g: 0.1, life: 12 })
  a.back.push(() => at(0, GROUND + (1 - s.level) * 34, 1, () => sea(t, false)))
  a.front.push(() => at(a.x, GROUND - a.pose.up + 3 + (1 - s.level) * 20, 1, surfboard, a.pose.lean * 0.4, 0, 12), () => at(0, GROUND + (1 - s.level) * 34, 1, () => sea(t + 14, true)))
}
const reply: Scene['act'] = (a, s) => {
  const t = a.since
  const m = t % 66
  a.back.push(() => at(94, GROUND + sunk(s), 1, () => typewriter(t)))
  a.want.turn = 5; a.want.lookX = 2; a.want.lookY = m > 54 ? -2 : 1
  if (m < 54) { a.hand('r', 32, -13 - Math.max(0, wave(t, 7)) * 6); a.hand('l', 13, -12 - Math.max(0, wave(t, 7, 0.5)) * 5); a.want.lean = 3; a.mouth = 'cat'; a.want.up = Math.abs(wave(t, 14)) * 1 } else { a.hand('r', 30 + (m - 54), -30); a.want.lean = 6; a.eyes = 'happy' }
  if (m === 64 && s.level > 0.9) s.emit('note', 116, GROUND - 34, C.gold, { vx: 0.3, vy: -0.9, life: 20 })
}
const conduct: Scene['act'] = (a, s) => {
  const t = a.since
  a.back.push(() => at(a.home, GROUND + (1 - s.level) * 10, 1, podium))
  a.want.up = 6 * s.level + Math.abs(wave(t, 24)) * 2; a.want.turn = -5; a.want.lookX = -2; a.want.lean = wave(t, 24) * 3
  const [bx, by] = [-24 - wave(t, 24) * 7, -38 + Math.abs(wave(t, 24)) * -9]
  a.hand('l', bx, by); a.hand('r', 24 - wave(t, 24) * 4, -34 - Math.abs(wave(t, 24, 0.25)) * 9)
  a.held = () => { for (let i = 0; i < 6; i++) box(bx - 4 - i * 2, by - 4.2 - i * 1.6, 3, 2.2, C.gray); for (let i = 0; i < 6; i++) box(bx - 4 - i * 2, by - 5 - i * 1.6, 3, 2, i > 3 ? C.white : C.paper) }
  const m = t % 160
  if (m < 90) a.want.lid = 0.5 + Math.abs(wave(t, 48)) * 0.5; else if (m < 130) { a.eyes = 'happy'; a.mouth = 'smile' } else { a.want.brow = 0.5; a.mouth = 'oh' }
  if (t % 22 === 5) s.emit('note', a.x - 34, GROUND - 48, [C.blue, C.pink, C.gold][Math.floor(t / 22) % 3] ?? C.blue, { vx: -0.7, vy: -0.6, life: 36 })
}
const compact: Scene['act'] = (a, s) => {
  const t = a.since
  const round = 130
  const m = t % round
  const full = clamp(1 - m / 92, 0, 1)
  const beat = m % 18
  const isShut = m > 96
  const press = isShut ? 0 : beat < 5 ? 1 - beat / 5 : 0
  const high = 13 + full * 12 - press * 6
  a.back.push(() => at(64, GROUND + sunk(s) * 0.5, 1, () => suitcase(press, isShut ? 0 : full)))
  a.want.up = (high * s.level) + (isShut ? 0 : arc(beat, 4, 18) * 13)
  a.want.tall = beat < 4 && !isShut ? 0.8 : 1.03; a.want.wide = beat < 4 && !isShut ? 1.14 : 0.98; a.want.sit = isShut ? 1 : 0
  if (isShut) { a.eyes = m > 104 ? 'happy' : 'open'; a.mouth = 'grin'; a.want.blush = 0.6; a.hand('both', 24, m < 116 ? -38 : -18) } else { a.want.brow = 0.8; a.mouth = beat < 5 ? 'wobble' : 'flat'; a.hand('both', 26, beat < 5 ? -20 : -34); a.want.lookY = 1.5; if (beat < 5) a.eyes = 'squeeze' }
  if (beat === 4 && !isShut) s.emit('puff', 64 + (hash(t) > 0.5 ? 30 : -30), GROUND - 6, C.page, { vx: hash(t) > 0.5 ? 0.8 : -0.8, vy: -0.3, life: 14 })
  if (m === 97) { s.emit('star', 88, GROUND - 14, C.gold, { vx: 0.5 }); s.emit('star', 40, GROUND - 14, C.gold, { vx: -0.5 }) }
}
const stuck: Scene['act'] = (a, s) => {
  const t = a.since
  const m = t % 170
  desk('stuck')(a, s, t)
  a.want.brow = -0.7; a.want.turn = 4; a.want.lookX = 2
  if (m < 100) {
    // Maybe it is better over here.
    a.go(44 + Math.sin(t / 30) * 9, 1); a.want.turn = 3
    const [hx, hy] = [26 + wave(t, 44) * 4, -50 + wave(t, 60) * 3]
    a.hand('r', hx, hy); a.want.lookY = -3; a.want.tall = 1.05
    a.held = () => { box(hx - 1, hy - 18, 2, 15, C.gray); box(hx - 6, hy - 18, 12, 1.5, C.gray); box(hx - 4, hy - 14, 8, 1.5, C.gray); box(hx - 1.5, hy - 21, 3, 3, Math.floor(t / 9) % 2 ? C.red : C.wine); for (let i = 0; i < Math.floor(t / 9) % 4; i++) box(hx + 6 + i * 3, hy - 19 - i, 1.5, 4 + i * 2, C.gold) }
    if (m % 50 === 40) s.emit('what', a.x - 20, GROUND - 56, C.violet, { vy: -0.4 })
  } else {
    // Or else it needs a good smack.
    const b = (m - 100) % 22
    a.go(56, 2); a.want.brow = 0.9; a.mouth = 'pout'; a.hand('r', b < 9 ? 16 : 33, b < 9 ? -46 : -32); a.want.lean += b < 9 ? -4 : 6
    if (b === 11) { s.knock = 4; s.emit('dust', 78, GROUND - 46, C.gold, { vx: -1, vy: -1 }); s.emit('dust', 78, GROUND - 38, C.gold, { vx: -1.3, vy: -0.4 }) }
  }
}
const spent: Scene['act'] = (a, s) => {
  const t = a.since
  a.back.push(() => at(a.home, GROUND + (1 - s.level) * 10, 1, cushion))
  a.want.up = 6 * s.level; a.want.sit = 1; a.want.tall = 0.94 + wave(t, 90) * 0.015; a.want.lid = 0.45
  const m = t % 170
  const isSip = m > 90 && m < 126
  a.hand('r', 14, isSip ? -22 : -14); a.hand('l', -9, isSip ? -22 : -14)
  if (isSip) { a.want.lid = 0; a.want.lean = -2; a.want.blush = 0.8 } else if (m > 125 && m < 150) { a.eyes = 'happy'; a.mouth = 'smile'; a.want.blush = 1 }
  a.held = () => at(2, isSip ? -24 : -16, 1, () => mug(t))
}
/** He has sat down with a sign, since the last thing Claude said was a question, and it is still open. */
const asks: Scene['act'] = (a, s) => {
  const t = a.since
  const m = t % 200
  a.hand('r', 28, -26)
  if (t < 60 * 30) {
    a.want.lean = wave(t, 60) * 2; a.want.lookY = 1; a.mouth = m < 120 ? 'smile' : ''
    if (m > 150) { a.hop(154, 164, 6); a.hop(168, 178, 6); a.want.big = 1 }
    if (m > 120 && m < 150) { a.want.lookX = -3; a.want.stride = 0.5; a.want.step = Math.floor(t / 6) % 2 ? 1.5 : 0 }
  } else {
    // Seen, and still nothing.
    a.want.brow = -1; a.want.lookY = 2; a.want.tall = 0.95; a.eyes = m > 60 ? 'teary' : 'open'; a.want.big = 1; a.mouth = m > 60 ? 'wobble' : ''; a.want.lean = -2
    if (m > 100 && m < 150) { a.want.lookX = 0; a.want.lookY = 1; a.want.big = 2.5 }
    if (m === 70) s.emit('drop', a.x + 14, GROUND - 28, C.sky, { vy: 0.2, g: 0.05, life: 26 })
    a.front.push(() => at(a.x - 40, GROUND - 52, 1, () => { for (const x of [0, 5]) { box(x, 3, 2, 2, C.blue); box(x + 2, 5, 2, 2, C.blue); box(x + 4, 3, 2, 2, C.blue); box(x + 6, 1, 2, 2, C.blue); box(x + 8, -1, 2, 2, C.blue) } }))
  }
  const by = t < 60 * 30 ? wave(t, 40) * 1.5 : 4
  a.held = () => at(29, -46 + by, 1, () => sign(t), a.pose.lean + wave(t, 40) * 2, 22, 40)
}
const done: Scene['act'] = (a, s) => {
  const t = a.since
  a.want.blush = 0.9
  if (!s.isBig) {
    a.eyes = t > 5 ? 'happy' : 'open'; a.mouth = 'grin'; a.hop(6, 18, 11); a.hop(22, 34, 8)
    if (t > 4 && t < 36) a.hand('both', 25, -42); else if (t > 40) a.want.lean = wave(t, 20) * 2
    if (t === 8 || t === 24) for (let i = 0; i < 4; i++) s.emit('star', a.x + (i - 1.5) * 18, GROUND - 48 - (i % 2) * 8, i % 2 ? C.gold : C.pink, { vx: (i - 1.5) * 0.5, vy: -0.9, life: 22 })
    return
  }
  // A long one deserves more: a leap with a spin, and confetti.
  a.eyes = t % 60 > 40 ? 'stars' : 'happy'; a.mouth = 'grin'
  a.hop(6, 28, 28); a.hop(36, 48, 10); a.hop(52, 64, 10); a.hop(68, 80, 10)
  if (t > 8 && t < 26) a.want.turn = t < 12 ? 20 : t < 20 ? 40 : -12
  a.hand('both', 25, t < 84 ? -48 + wave(t, 10) * 4 : -22)
  if (t === 14 || t === 38 || t === 56) for (let i = 0; i < 14; i++) s.emit('confetti', a.x + (i - 6.5) * 3, GROUND - 40, [C.gold, C.pink, C.blue, C.green, C.violet][i % 5] ?? C.gold, { vx: (i - 6.5) * 0.35, vy: -2.6 - hash(t + i) * 1.6, g: 0.11, life: 52 })
}
const pause: Scene['act'] = (a, s) => {
  const t = a.since
  if (t === 2) s.emit('bang', a.x, GROUND - 60, C.red, { vy: -0.3, life: 22 })
  if (t < 26) { a.hop(1, 10, 9); a.want.big = 2.5; a.mouth = 'oh'; a.hand('both', 27, -36) } else { a.want.lookX = wave(t, 80) * 3; a.want.brow = -0.4; a.mouth = t % 120 < 60 ? 'flat' : ''; a.hand('both', 7, -14) }
}

export const SCENES: Readonly<Record<string, Scene>> = {
  ponder: { set: '', home: 50, act: ponder }, command: { set: 'desk', home: 42, act: command }, code: { set: 'desk', home: 42, act: code }, think: { set: 'desk', home: 42, act: think }, stuck: { set: 'desk', home: 42, act: stuck },
  read: { set: 'books', home: 58, act: reads }, search: { set: '', home: 64, act: search }, web: { set: 'sea', home: 58, act: surf }, reply: { set: 'typewriter', home: 46, act: reply }, team: { set: 'podium', home: 70, act: conduct },
  compact: { set: 'case', home: 64, act: compact }, spent: { set: 'cushion', home: 70, act: spent }, asks: { set: '', home: 72, act: asks }, done: { set: '', home: 64, act: done }, pause: { set: '', home: 64, act: pause },
}
export { byFeet, mug, book }
