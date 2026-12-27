/** One flat rectangle: x, y, width, height, color, in stage pixels. */
export type Part = readonly [number, number, number, number, string]

/** The message box's top edge: the ground everyone stands on. Nothing is drawn below it. */
export const GROUND = 120
/** His own part of the stage, and what each mini adds to its left. */
export const WIDE = 128
export const MINI_WIDE = 50
export const MOST_MINIS = 5

export const C = {
  clay: '#d97757', light: '#eb9b7d', shade: '#bd5f41', deep: '#9c4a31', arm: '#cf6b4b', ink: '#1f1614', brow: '#6e3020',
  white: '#ffffff', paper: '#f6f2e9', page: '#e6dfd0', line: '#a9a294', gray: '#8c8a88', slate: '#626675', night: '#373a47',
  red: '#dc4b52', wine: '#a5313c', gold: '#f7c64f', amber: '#cf8c2b', green: '#56b574', pine: '#2f7d52', mint: '#a5e3bd',
  blue: '#6aabf1', navy: '#3a68b4', sky: '#b9defa', violet: '#9270dc', plum: '#6243a8', pink: '#f7a3bb', rose: '#df6f93',
  blush: '#ee8d80', brown: '#8d5c3d', bark: '#5f3a27', sand: '#deb987', tan: '#b98c5a', cyan: '#8fe3ee',
} as const

/**
 * The drawing under way. What is drawn sits around an origin (`x`, `y`), `k` times as large, and leans: what is `tall` above
 * `foot` is moved `lean` pixels to the side, in whole pixels a row, so that a tilt still looks like pixel art.
 */
/**
 * Part of the picture that belongs together, such as him or his hat, with its shapes counted from its own corner. When it only
 * moves, that corner is all that changes, and the app has next to nothing to draw anew.
 */
export type Layer = { key: string; x: number; y: number; parts: Part[] }
type Pen = { layers: Layer[]; layer: Layer; wide: number; cut: string[]; x: number; y: number; k: number; lean: number; foot: number; tall: number; left: number; top: number; right: number; from: number; to: number }
const ground = (): Layer => ({ key: 'stage', x: 0, y: 0, parts: [] })
export const pen: Pen = { layers: [], layer: ground(), wide: 1, cut: [], x: 0, y: 0, k: 1, lean: 0, foot: 0, tall: 1, left: 0, top: 0, right: WIDE, from: -1e4, to: 1e4 }

/** How far up he can go is up to the window: `sky` pixels above the usual stage. */
export const begin = (left: number, sky = 0, right = WIDE): void => {
  const layer = ground()
  Object.assign(pen, { layers: [layer], layer, wide: 1, cut: [], x: 0, y: 0, k: 1, lean: 0, foot: 0, tall: 1, left, right, top: -sky, from: -1e4, to: 1e4 })
}
/** Draws something around another origin, always a whole pixel, so that what moves keeps its shape. Then puts the pen back. */
export const at = (x: number, y: number, k: number, draw: () => void, lean = 0, foot = 0, tall = 1): void => {
  const { x: ox, y: oy, k: ok, lean: ol, foot: of, tall: ot } = pen
  Object.assign(pen, { x: Math.round(ox + x * ok * pen.wide), y: Math.round(oy + y * ok), k: ok * k, lean, foot, tall })
  draw()
  Object.assign(pen, { x: ox, y: oy, k: ok, lean: ol, foot: of, tall: ot })
}
/** Draws something as a layer of its own, that starts where the pen is. */
export const layer = (key: string, draw: () => void): void => {
  const before = pen.layer
  const mine: Layer = { key, x: Math.round(pen.x), y: Math.round(pen.y), parts: [] }
  pen.layers.push(mine); pen.layer = mine
  draw()
  pen.layer = before
  // What comes after it in the layer around it still goes on top.
  if (pen.layers.at(-1) !== before) { const rest: Layer = { key: `${before.key}+`, x: before.x, y: before.y, parts: [] }; pen.layers.push(rest); pen.layer = rest }
}
/** Stretches what is drawn sideways, such as a hat on a head that has been squashed. */
export const stretched = (by: number, draw: () => void): void => {
  const { wide } = pen
  pen.wide = wide * by
  draw()
  pen.wide = wide
}
/** All of it, counted from the corner of the stage. */
export const flat = (layers: readonly Layer[]): Part[] => layers.flatMap(({ x, y, parts }) => parts.map(([px, py, w, h, color]): Part => [px + x, py + y, w, h, color]))
/** Keeps what is drawn between two stage columns, such as eyes going round the side of his head. */
export const between = (from: number, to: number, draw: () => void): void => {
  const { from: a, to: b } = pen
  Object.assign(pen, { from: Math.max(a, from), to: Math.min(b, to) })
  draw()
  Object.assign(pen, { from: a, to: b })
}

const lay = (left: number, top: number, right: number, bottom: number, color: string): void => {
  const l = Math.max(left, pen.left, pen.from)
  const r = Math.min(right, pen.right, pen.to)
  const t = Math.max(pen.top, top)
  const b = Math.min(GROUND, bottom)
  if (top < pen.top || left < pen.left || right > pen.right) pen.cut.push(pen.layer.key)
  if (r > l && b > t) pen.layer.parts.push([l - pen.layer.x, t - pen.layer.y, r - l, b - t, color])
}
/** A rectangle. However small it gets on a mini, something of it stays. */
export const box = (x: number, y: number, w: number, h: number, color: string): void => {
  if (w <= 0 || h <= 0) return
  const { k, lean, wide } = pen
  const left = Math.round(pen.x + x * k * wide)
  const top = Math.round(pen.y + y * k)
  const right = Math.max(left + (w * k >= 0.45 ? 1 : 0), Math.round(pen.x + (x + w) * k * wide))
  const bottom = Math.max(top + (h * k >= 0.45 ? 1 : 0), Math.round(pen.y + (y + h) * k))
  if (Math.abs(lean) * k < 0.5) return lay(left, top, right, bottom, color)
  const foot = pen.y + pen.foot * k
  const by = (row: number): number => Math.round((lean * k * (foot - row - 0.5)) / (pen.tall * k))
  let from = top
  let shift = by(top)
  for (let row = top + 1; row <= bottom; row++) {
    const next = row === bottom ? Number.NaN : by(row)
    if (next === shift) continue
    lay(left + shift, from, right + shift, row, color)
    from = row
    shift = next
  }
}

/** Something `thick` from one place to another that isn't straight: in as few steps as it takes. */
export const limb = (x: number, y: number, x2: number, y2: number, thick: number, color: string, side: string): void => {
  const half = thick / 2
  const isTall = Math.abs(y2 - y) >= Math.abs(x2 - x)
  const [from, to, a, b] = isTall ? (y < y2 ? [y, y2, x, x2] : [y2, y, x2, x]) : x < x2 ? [x, x2, y, y2] : [x2, x, y2, y]
  const along = Math.max(1, to - from)
  let start = from
  let by = Math.round(a)
  for (let n = from + 1; n <= to + 1; n++) {
    const next = n > to ? Number.NaN : Math.round(a + ((b - a) * (n - from)) / along)
    if (next === by) continue
    const end = Number.isNaN(next) ? to : n
    if (isTall) { box(by - half, start - 1, thick, end - start + 2, color); box(by + half - 1, start - 1, 1, end - start + 2, side) } else { box(start - 1, by - half, end - start + 2, thick, color); box(start - 1, by + half - 1, end - start + 2, 1, side) }
    start = n; by = next
  }
}

/** A small picture spelled out in rows, a letter for each pixel's color. */
export type Sprite = { w: number; h: number; runs: readonly (readonly [number, number, number, number, string])[] }
const INKS: Readonly<Record<string, string>> = {
  k: C.ink, w: C.white, p: C.paper, q: C.page, l: C.line, g: C.gray, d: C.slate, D: C.night, r: C.red, R: C.wine, y: C.gold, Y: C.amber,
  n: C.green, N: C.pine, m: C.mint, b: C.blue, B: C.navy, s: C.sky, v: C.violet, V: C.plum, i: C.pink, I: C.rose, t: C.brown, T: C.bark,
  a: C.sand, A: C.tan, c: C.cyan, o: C.clay, O: C.shade, h: C.light, x: C.brow,
}
/** Read once, in as few rectangles as it takes: runs, and the same run in the rows under it. */
export const sprite = (...rows: string[]): Sprite => {
  const runs: [number, number, number, number, string][] = []
  const done = rows.map(row => [...row].map(() => false))
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ink = row[x] ?? '.'
      if (ink === '.' || done[y]?.[x] === true) continue
      let w = 1
      while (row[x + w] === ink && done[y]?.[x + w] !== true) w++
      const run = ink.repeat(w)
      let h = 1
      while (rows[y + h]?.slice(x, x + w) === run) h++
      for (let j = y; j < y + h; j++) done[j]?.fill(true, x, x + w)
      runs.push([x, y, w, h, INKS[ink] ?? C.ink])
    }
  })

  return { w: Math.max(...rows.map(row => row.length)), h: rows.length, runs }
}
/** Puts one down with its middle at `x` and its top at `y`. `ink` paints all of it one color. */
export const stamp = (s: Sprite, x: number, y: number, flip = false, ink?: string): void => {
  const left = x - Math.floor(s.w / 2)
  for (const [rx, ry, w, h, color] of s.runs) box(left + (flip ? s.w - rx - w : rx), y + ry, w, h, ink ?? color)
}

export const clamp = (n: number, from: number, to: number): number => Math.max(from, Math.min(to, n))
export const mix = (a: number, b: number, p: number): number => a + (b - a) * p
/** How far `t` has got from one moment to another, eased, from 0 to 1. */
export const ease = (t: number, from: number, to: number): number => {
  const p = clamp((t - from) / (to - from), 0, 1)

  return p * p * (3 - 2 * p)
}
/** Up and down again between two moments, like a hop: 0, 1 halfway, 0. */
export const arc = (t: number, from: number, to: number): number => {
  const p = (t - from) / (to - from)

  return p <= 0 || p >= 1 ? 0 : 4 * p * (1 - p)
}
export const wave = (t: number, period: number, offset = 0): number => Math.sin(((t / period + offset) * Math.PI * 2))
export const random = (from: number, to: number): number => from + Math.random() * (to - from)
export const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T
/** The same scattered number from 0 to 1 for the same `n`. */
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453

  return s - Math.floor(s)
}
