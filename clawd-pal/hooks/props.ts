import { arc, at, box, C, clamp, ease, hash, sprite, stamp, wave } from './art'

/** What he works with. All of it stands on the ground at y 0, and is drawn around its own middle. */

const CODE = [C.blue, C.gold, C.mint, C.pink, C.paper, C.violet] as const
const line = (seed: number, x: number, y: number, room: number, dim = false): void => {
  let from = Math.floor(hash(seed) * 4) * 3
  for (let i = 0; i < 3; i++) {
    const w = 4 + Math.floor(hash(seed * 3 + i) * 9)
    if (from + w > room) break
    box(x + from, y, w, 2, dim ? C.gray : (CODE[Math.floor(hash(seed * 7 + i) * 6)] ?? C.paper))
    from += w + 2
  }
}

/** The screens, each 40 by 26. */
const codeScreen = (t: number): void => {
  const round = Math.floor(t / 96)
  const s = t % 96
  const up = Math.round(ease(s, 84, 96) * 8)
  for (let r = 0; r < 8; r++) {
    const y = 2 + r * 4 - up
    if (y < 1 || y > 23) continue
    if (r !== 3) { line(round * 2 + r + 5, 3, y, 34); continue }
    if (s < 42) {
      const cut = ease(s, 16, 26)
      if (s > 14) box(0, y - 1, 40 * cut, 4, '#6b2a34')
      if (s < 34) line(round * 2 + r + 5, 3, y, 34 * (1 - ease(s, 28, 36)))
      if (s > 18 && s < 34) box(3, y + 0.5, 30 * cut, 1, C.red)
    } else {
      box(0, y - 1, 40, 4, '#20503a')
      const typed = ease(s, 44, 74) * 30
      box(3, y, Math.min(9, typed), 2, C.mint); if (typed > 11) box(14, y, Math.min(12, typed - 11), 2, C.gold); if (typed > 25) box(28, y, typed - 25, 2, C.paper)
      if (s < 78) box(4 + typed, y - 1, 1, 4, C.white)
    }
  }
}
const shellScreen = (t: number): void => {
  const n = Math.floor(t / 9)
  const rows = Math.min(5, n)
  for (let i = 0; i < rows; i++) {
    const at = n - rows + i
    const isAsk = at % 6 === 0
    const y = 2 + i * 4
    if (isAsk) { box(3, y, 2, 2, C.gold); box(7, y, 8 + hash(at) * 14, 2, C.white) } else { box(3, y, 5 + hash(at) * 10, 2, hash(at + 9) > 0.75 ? C.gold : C.green); box(20, y, hash(at + 3) * 15, 2, C.pine) }
  }
  box(3, 2 + rows * 4, 2, 2, C.gold); if (Math.floor(t / 7) % 2) box(7, 2 + rows * 4 - 0.5, 2, 3, C.mint)
}
/** While he thinks partway through, a small Clawd bounces around on it, like on an old DVD player. */
const saverScreen = (t: number): void => {
  const bounce = (n: number, room: number): number => { const m = n % (room * 2); return m > room ? room * 2 - m : m }
  const hits = Math.floor((t * 0.5) / 28) + Math.floor((t * 0.4) / 17)
  const ink = [C.clay, C.blue, C.green, C.gold, C.pink, C.violet][hits % 6] ?? C.clay
  const [x, y] = [1 + bounce(t * 0.5, 28), 1 + bounce(t * 0.4, 17)]
  box(x + 1, y, 8, 5, ink); box(x, y + 2, 10, 2, ink); [1.5, 3.5, 5.5, 7.5].forEach(i => box(x + i, y + 5, 1, 2, ink)); box(x + 2, y + 1, 1, 2, C.ink); box(x + 7, y + 1, 1, 2, C.ink)
}
const lostScreen = (t: number): void => {
  const f = Math.floor(t / 3)
  for (let i = 0; i < 16; i++) box(hash(f * 17 + i) * 36, 1 + hash(f * 5 + i * 3) * 23, 2 + hash(i + f) * 6, 1, i % 3 ? C.slate : C.gray)
  const on = Math.floor(t / 10) % 4
  for (let i = 0; i < 3; i++) { const w = 6 + i * 6; const y = 16 - i * 4; box(20 - w / 2 + 1, y, w - 2, 2, i < on ? C.paper : C.slate); box(20 - w / 2, y + 1, 2, 2, i < on ? C.paper : C.slate); box(20 + w / 2 - 2, y + 1, 2, 2, i < on ? C.paper : C.slate) }
  box(19, 20, 2, 2, C.paper); for (let i = 0; i < 5; i++) { box(27 + i, 15 + i, 2, 2, C.red); box(31 - i, 15 + i, 2, 2, C.red) }
}
export type Screen = 'code' | 'command' | 'think' | 'stuck' | 'off'
const SCREENS: Readonly<Record<Screen, (t: number) => void>> = { code: codeScreen, command: shellScreen, think: saverScreen, stuck: lostScreen, off: () => undefined }

export const monitor = (screen: Screen, t: number, knock = 0): void => {
  const isOld = screen === 'command' || screen === 'stuck'
  box(-12, -4, 24, 4, isOld ? C.tan : C.slate); box(-12, -4, 24, 1, isOld ? C.sand : C.gray); box(-4, -11, 8, 7, isOld ? C.tan : C.slate)
  at(0, 0, 1, () => {
    if (isOld) { box(-25, -47, 50, 37, C.tan); box(-24, -48, 48, 37, C.sand); box(-24, -48, 48, 1, '#f0d3aa'); box(-22, -46, 44, 30, C.bark); box(15, -14, 3, 2, C.green); box(20, -14, 2, 2, C.brown); [0, 3, 6].forEach(x => box(-20 + x, -14, 2, 1, C.brown)) } else { box(-23, -47, 46, 36, C.night); box(-24, -46, 48, 34, C.night); box(-22, -47, 44, 1, C.gray); box(-1, -13, 2, 1, C.mint) }
    box(-20, -44, 40, 26, screen === 'command' ? '#12241b' : screen === 'stuck' ? '#17171c' : '#1b2030')
    at(-20, -44, 1, () => SCREENS[screen](t))
    if (screen !== 'off') { box(-19, -43, 8, 1, '#ffffff'); box(-19, -42, 1, 3, '#ffffff') }
  }, knock, 0, 48)
}
/** Its keys go down where his hands come down. */
export const keyboard = (t: number, left: number, right: number): void => {
  box(-20, -6, 48, 6, C.gray); box(-20, -7, 48, 2, C.paper); box(-20, -1, 48, 1, C.slate)
  for (let i = 0; i < 11; i++) { const x = -18 + i * 4; const isDown = (Math.abs(x - left) < 4 && t % 8 < 3) || (Math.abs(x - right) < 4 && (t + 4) % 8 < 3); box(x, isDown ? -5.5 : -6.5, 3, 2, isDown ? C.gold : C.page) }
}

export const typewriter = (t: number): void => {
  const s = t % 66
  const back = ease(s, 56, 64)
  const by = Math.round(mixed(7, -7, Math.min(1, s / 54)) * (1 - back) + 7 * back)
  const sheet = Math.floor(t / 66) % 4
  const tall = 10 + (sheet + Math.min(1, s / 60)) * 6
  at(by, 0, 1, () => {
    box(-12, -18 - tall, 24, tall, C.paper); box(-12, -18 - tall, 24, 1, C.white); box(11, -18 - tall, 1, tall, C.line)
    for (let i = 0; i < sheet * 2 + 2; i++) { const y = -20 - i * 3; if (y > -17 - tall && y < -19) box(-9, y, i === 0 ? clamp(s / 54, 0, 1) * 18 : 10 + hash(i + sheet * 5) * 8, 1, i % 5 === 3 ? C.clay : C.gray) }
    box(-17, -19, 34, 4, C.night); box(-20, -19, 3, 4, C.gold); box(17, -19, 3, 4, C.gold); box(-17, -19, 34, 1, C.slate)
  })
  box(-17, -16, 34, 10, '#3f9c94'); box(-17, -16, 34, 1, '#7fd0c5'); box(-20, -8, 40, 8, '#3f9c94'); box(-20, -1, 40, 1, '#276a66'); box(-6, -13, 12, 3, C.gold)
  for (let i = 0; i < 8; i++) box(-16 + i * 4, (t + i * 3) % 9 < 3 ? -5 : -6, 3, 2, C.paper)
}
const mixed = (a: number, b: number, p: number): number => a + (b - a) * p

/** A book that lies open in his hands. */
export const book = (t: number, ink: string = C.blue): void => {
  box(-18, -19, 36, 16, ink); box(-18, -4, 36, 1, C.navy); box(-16, -20, 15, 15, C.paper); box(1, -20, 15, 15, C.paper); box(-1, -19, 2, 15, C.line)
  for (let i = 0; i < 4; i++) { box(-14, -17 + i * 3, 7 + hash(i + 2) * 4, 1, C.line); box(3, -17 + i * 3, 6 + hash(i + 7) * 5, 1, C.line) }
  const s = t % 100
  if (s > 80) { const p = ease(s, 80, 98); const w = 15 * Math.cos(p * Math.PI); box(w > 0 ? 1 : w - 1, -21 - arc(p, 0, 1) * 3, Math.abs(w), 15, C.white); box(w > 0 ? w : w - 1, -21 - arc(p, 0, 1) * 3, 1, 15, C.line) }
}
export const pile = (n: number): void => {
  const inks = [C.red, C.gold, C.green, C.violet, C.blue]
  for (let i = 0; i < n; i++) { const x = Math.round((hash(i + 4) - 0.5) * 6); box(-13 + x, -5 * (i + 1), 26, 5, inks[i % 5] ?? C.red); box(-12 + x, -5 * (i + 1) + 1, 24, 2, C.paper); box(-13 + x, -5 * i - 1, 26, 1, C.night) }
}
export const magnifier = (): void => {
  box(-1.5, 9, 4, 11, C.brown); box(1, 9, 1.5, 11, C.bark); box(-1, 7, 3, 3, C.gold)
  box(-5, -9, 10, 18, C.gold); box(-9, -5, 18, 10, C.gold); box(-7.5, -7.5, 15, 15, C.gold); box(-4, -7, 8, 14, '#d6f1f7'); box(-7, -4, 14, 8, '#d6f1f7'); box(-6, -6, 12, 12, '#d6f1f7')
}

/** The web is there to be surfed. Answers how high the wave is somewhere. */
export const swell = (x: number, t: number): number => 13 + Math.sin(x / 19 + t / 9) * 3 + Math.sin(x / 9 - t / 14) * 1.5 + Math.max(0, 1 - Math.abs(x - 112) / 26) * 14
export const sea = (t: number, isFront: boolean): void => {
  for (let x = 0; x < 128; x += 4) {
    const edge = Math.min(1, x / 12, (128 - x) / 8)
    const h = swell(x, t) * edge - (isFront ? 5 : 0)
    if (h < 1) continue
    if (isFront) { box(x, -h, 4, h, '#4f93dd'); box(x, -h, 4, 1.5, hash(Math.floor(x / 4 + t / 5)) > 0.4 ? C.sky : C.blue); continue }
    box(x, -h, 4, h, C.navy); box(x, -h, 4, 2, x > 94 || hash(Math.floor(x / 4 - t / 6)) > 0.6 ? C.white : C.sky)
  }
}
export const surfboard = (): void => { box(-26, -4, 52, 3, C.gold); box(-29, -5, 5, 3, C.gold); box(24, -5, 6, 3, C.gold); box(-22, -4, 44, 1, C.red); box(-26, -1.5, 50, 1, C.amber) }

/** Everything goes in, if he jumps on it often enough. `press` is how far down it is, from 0 to 1, and `full` how much sticks out. */
export const suitcase = (press: number, full: number): void => {
  const h = 14 + full * 12 - press * 6
  if (full > 0.1) [[-20, C.paper, 8], [-9, C.sky, 6], [4, C.paper, 9], [14, C.mint, 6]].forEach(([x, ink, w], i) => box(Number(x) - full * 3, -h + 3 + (i % 2), Number(w) + full * 6, 4 + (i % 3), String(ink)))
  box(-26, -9, 52, 9, C.brown); box(-26, -1, 52, 1, C.bark); box(-26, -h, 52, 5, C.tan); box(-26, -h, 52, 1, C.sand); box(-26, -h + 4, 52, 1, C.bark)
  ;[-17, 13].forEach(x => { box(x, -9, 4, 9, C.bark); box(x, -h, 4, 5, C.bark); box(x, -8, 4, 2, C.gold) }); box(-3, -7, 7, 3, C.gold)
}
export const podium = (): void => { box(-24, -5, 48, 5, C.brown); box(-26, -6, 52, 2, C.tan); box(-26, -6, 52, 1, C.sand); box(-20, -3, 40, 1, C.gold) }
export const cushion = (): void => { box(-27, -7, 54, 7, C.violet); box(-29, -5, 58, 4, C.violet); box(-25, -7, 50, 1, '#b49aee'); box(-27, -1, 54, 1, C.plum); [-29, 27].forEach(x => box(x, -7, 3, 2, C.gold)) }
export const mug = (t: number, ink: string = C.paper): void => {
  box(-5, -5, 9, 10, ink); box(4, -3, 3, 1, ink); box(6, -2, 1, 4, ink); box(4, 2, 3, 1, ink); box(-4, -5, 7, 2, C.brown); box(-5, 4, 9, 1, C.line); box(-3, 0, 2, 2, C.red); box(-1, 0, 2, 2, C.red); box(-2, 2, 2, 1, C.red)
  for (let i = 0; i < 3; i++) { const s = (t * 0.5 + i * 7) % 21; box(-3 + i * 2 + wave(t, 30, i / 3), -8 - s * 0.5, 1.5, 3, s < 14 ? C.paper : C.line) }
}
export const sign = (t: number): void => {
  box(-1.5, 0, 3, 22, C.brown); box(0.5, 0, 1, 22, C.bark); box(-12, -17, 24, 18, C.tan); box(-11, -16, 22, 16, C.paper); box(-12, 0, 24, 1, C.brown)
  stamp(QUESTION, 0, -13 + (Math.floor(t / 14) % 2))
}
export const QUESTION = sprite('.rrrr.', 'rr..rr', '....rr', '..rrr.', '..rr..', '......', '..rr..', '..rr..')
/** A command that he left running: his little washing machine. */
export const washer = (state: string, t: number): void => {
  const on = state === 'running'
  at(on ? Math.floor(t / 2) % 2 * 0.6 : 0, 0, 1, () => {
    box(-10, -22, 20, 21, C.paper); box(-10, -22, 20, 4, C.page); box(9, -21, 1, 20, C.line); box(-8, -1, 3, 1, C.slate); box(5, -1, 3, 1, C.slate)
    box(-7, -21, 4, 2, C.line); box(5, -21, 2, 2, on ? (Math.floor(t / 8) % 2 ? C.gold : C.amber) : state === 'completed' ? C.green : C.red)
    box(-6, -15, 12, 10, C.gray); box(-5, -16, 10, 12, C.gray); box(-4, -14, 8, 8, C.navy)
    if (on) { const a = t / 5; box(-1.5 + Math.cos(a) * 2.5, -11.5 + Math.sin(a) * 2.5, 3, 3, C.red); box(-1.5 + Math.cos(a + 2.1) * 2.5, -11.5 + Math.sin(a + 2.1) * 2.5, 3, 3, C.gold); box(-1.5 + Math.cos(a + 4.2) * 2.5, -11.5 + Math.sin(a + 4.2) * 2.5, 3, 3, C.white) }
    else if (state === 'completed') { box(-3, -11, 2, 2, C.mint); box(-1, -9, 2, 2, C.mint); box(1, -11, 1.5, 2, C.mint); box(2, -13, 2, 2, C.mint) } else { for (let i = 0; i < 5; i++) { box(-3 + i, -13 + i, 2, 1.5, C.red); box(1 - i, -13 + i, 2, 1.5, C.red) } }
  })
}
export const laptop = (t: number, seed: number, state: 'on' | 'bad' | 'off'): void => {
  box(-12, -3, 26, 3, C.gray); box(-12, -3, 26, 1, C.paper); box(0, -22, 18, 19, C.slate); box(1, -21, 16, 15, state === 'off' ? C.ink : '#1b2030')
  if (state === 'bad') for (let i = 0; i < 4; i++) { box(6 + i * 1.6, -18 + i * 2.2, 2.5, 2.5, C.red); box(10.8 - i * 1.6, -18 + i * 2.2, 2.5, 2.5, C.red) }
  if (state === 'on') { const n = Math.floor(t / 14); for (let i = 0; i < 4; i++) box(3, -19 + i * 3.4, (i === 3 ? ((t % 14) / 14) : 1) * (4 + hash(n + i + seed * 9) * 8), 1.7, CODE[(n + i + seed) % 6] ?? C.blue) }
}

export const bubble = (w: number, h: number, isThought: boolean, draw: () => void): void => {
  const edge = C.line
  box(-w / 2, -h - 1, w, h + 2, edge); box(-w / 2 - 1, -h, w + 2, h, edge); box(-w / 2, -h, w, h, C.white)
  if (isThought) { box(-w / 2 - 2, 3, 5, 4, edge); box(-w / 2 - 1, 4, 3, 2, C.white); box(-w / 2 - 7, 9, 4, 4, edge); box(-w / 2 - 6, 10, 2, 2, C.white) } else { box(-w / 2 + 3, 0, 4, 2, C.white); box(-w / 2 + 3, 2, 2, 2, C.white) }
  at(0, -h / 2, 1, draw)
}
const GEAR = [sprite('..kk..', '.kkkk.', 'kk..kk', 'kk..kk', '.kkkk.', '..kk..'), sprite('k....k', '.kkkk.', '.k..k.', '.k..k.', '.kkkk.', 'k....k')] as const
const BULB = sprite('.yyyy.', 'yywwyy', 'yyyyyy', '.yyyy.', '..gg..', '..gg..')
const HEARTY = sprite('.rr.rr.', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...')
const BRACES = sprite('.bb...bb.', '.b.....b.', 'bb.....bb', '.b.....b.', '.bb...bb.')
/** What is on his mind, one thing after another. */
export const thought = (t: number): void => {
  const n = Math.floor(t / 70) % 4
  const s = t % 70
  if (n === 0) for (let i = 0; i < 3; i++) box(-7 + i * 6, -1 - arc((s + 60 - i * 5) % 30, 0, 14) * 3, 3, 3, C.slate)
  if (n === 1) { stamp(GEAR[Math.floor(t / 6) % 2] ?? GEAR[0], -3, -4, false, C.slate); stamp(GEAR[Math.floor(t / 6 + 1) % 2] ?? GEAR[0], 5, -2, false, C.clay) }
  if (n === 2) { stamp(BRACES, 0, -2); if (s > 24) box(-1, -0.5, 2, 2, C.clay) }
  if (n === 3) { if (s < 44) stamp(QUESTION, 0, -4, false, C.violet); else stamp(BULB, 0, -4 - arc(s, 44, 54) * 2) }
}
export const heartThought = (): void => stamp(HEARTY, 0, -2)

/** A little umbrella above the hand that holds it, in two colors, as it opens. */
export const umbrella = (x: number, y: number, open: number): void => {
  const top = y - 40
  box(x - 1, top + 2, 2, 42, C.bark)
  const rows: readonly (readonly [number, number])[] = [[-6, 5], [-4, 11], [-2, 16], [0, 20], [2, 22]]
  rows.forEach(([dy, half]) => {
    const w = half * (0.25 + 0.75 * open)
    box(x - w, top + dy, w * 2, 2, C.red)
    box(x - w * 0.58, top + dy, w * 0.36, 2, C.white); box(x + w * 0.22, top + dy, w * 0.36, 2, C.white)
  })
  box(x - 1, top - 9, 2, 3, C.gold)
  box(x - 1, y + 3, 4, 2, C.bark)
}
