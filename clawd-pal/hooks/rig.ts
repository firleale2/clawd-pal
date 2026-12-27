import { at, between, box, C, clamp, GROUND, layer, limb, pen, sprite, stamp, stretched } from './art'
import { FACES, HATS, NECKS } from './look'
import type { Look } from './look'

/**
 * How he holds himself, in pixels around the middle of his feet: 40 wide, 30 tall and on legs of 10, as he is everywhere
 * else. `up` lifts all of him. `wide` and `tall` squash and stretch his body, `lean` tips the top of it over, and `turn` slides
 * his face to one side, or all the way round at 40. `lx`, `ly`, `rx` and `ry` are where the middles of his hands are.
 */
export type Pose = {
  up: number; wide: number; tall: number; lean: number; turn: number; lookX: number; lookY: number; lid: number; big: number; brow: number; blush: number
  lx: number; ly: number; rx: number; ry: number; sit: number; step: number; stride: number
}
export const REST: Readonly<Pose> = { up: 0, wide: 1, tall: 1, lean: 0, turn: 0, lookX: 0, lookY: 0, lid: 1, big: 0, brow: 0, blush: 0, lx: -24, ly: -22.5, rx: 24, ry: -22.5, sit: 0, step: 0, stride: 0 }
export type Eyes = 'open' | 'happy' | 'dizzy' | 'hearts' | 'stars' | 'squeeze' | 'winkL' | 'winkR' | 'teary' | 'lens'
export type Mouth = '' | 'smile' | 'grin' | 'oh' | 'pout' | 'wobble' | 'flat' | 'yawn' | 'tongue' | 'cat' | 'chew'

const MOUTHS: Readonly<Record<Exclude<Mouth, ''>, ReturnType<typeof sprite>>> = {
  smile: sprite('k....k', '.kkkk.'), grin: sprite('kkkkkkk', 'kRRRRRk', '.kiiik.', '..kkk..'), oh: sprite('.kk.', 'kRRk', 'kRRk', '.kk.'), pout: sprite('.kkkk.', 'k....k'),
  wobble: sprite('.k..k.', 'k.kk.k'), flat: sprite('kkkk'), yawn: sprite('.kkkkk.', 'kRRRRRk', 'kRRRRRk', 'kRiiiRk', '.kiiik.', '..kkk..'), tongue: sprite('kkkkkk', '..iii.', '..iI..'),
  cat: sprite('k..k..k', '.kk.kk.'), chew: sprite('.kkk.', 'kkkkk'),
}
const HAPPY = sprite('..kk..', '.kkkk.', 'kk..kk', 'k....k')
const HEART = sprite('rr.rr', 'rrrrr', 'rrrrr', '.rrr.', '..r..')
const STAR = sprite('...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.')
const DIZZY = [sprite('.kkkk.', 'k....k', 'k.kk.k', 'k.k..k', 'k..kk.', '.k....'), sprite('.kkk..', 'k...k.', 'k.k..k', 'k.kk.k', 'k....k', '.kkkk.')] as const
const SQUEEZE = sprite('kk...', '..kk.', '....k', '..kk.', 'kk...')

/** What everything on him needs to know: where the parts of him are right now, in his own pixels. */
export type Frame = { top: number; mid: number; wide: number; tall: number; lean: number }
export const frameOf = (p: Pose): Frame => {
  const legs = 10 * (1 - p.sit * 0.75)
  const tall = 30 * p.tall

  return { top: -legs - tall, mid: -legs - tall * 0.42, wide: 40 * p.wide, tall, lean: p.lean }
}

const leg = (x: number, i: number, p: Pose): void => {
  const phase = Math.sin(p.step + (i % 2) * Math.PI)
  const lift = Math.max(0, phase) * 4 * p.stride
  const by = Math.cos(p.step + (i % 2) * Math.PI) * -2.5 * p.stride
  const long = 10 * (1 - p.sit * 0.75)
  box(x - 2.5, -long - 2, 5, 4, C.deep)
  box(x - 2.5 + by, -long, 5, long - lift, C.clay)
  box(x + 0.5 + by, -long, 2, long - lift, C.shade)
  box(x - 2.5 + by, -1.5 - lift, 5, 1.5, C.shade)
  if (p.sit > 0.5) { box(x - 3, -4, 6, 4, C.light); box(x - 3, -1, 6, 1, C.shade) }
}

/** An arm that stretches from his side to wherever its hand is. In front of him it is a little darker, or it would be lost. */
const arm = (side: -1 | 1, x: number, hy: number, mid: number, wide: number, isFront: boolean): void => {
  const sy = mid + 4.5
  // In front of him each hand keeps to its own side, or its sleeve would run right across him.
  const own = side * x
  const hx = isFront && own < 9 ? side * (9 - (9 - own) * 0.2) : x
  if (isFront) {
    // A sleeve no thicker than it has to be, from his side to a small paw.
    const out = side * (wide / 2 - 1)
    const [from, to] = [Math.min(sy, hy), Math.max(sy, hy)]
    if (to - from > 4) box(out - 2, from - 2, 4, to - from + 4, C.arm)
    const [l, r] = side > 0 ? [hx, out + 2] : [out - 2, hx]
    if (r > l) { box(l, hy - 2, r - l, 4, C.arm); box(l, hy + 1, r - l, 1, C.deep) }
    box(hx - 2.5, hy - 3, 5, 6, C.arm); box(hx - 2.5, hy + 2, 5, 1, C.deep); box(hx - 1.5, hy - 3, 3, 1, C.light); box(side > 0 ? hx - 2.5 : hx + 1.5, hy - 2, 1, 5, C.deep)
    return
  }
  if (Math.hypot(hx - side * 24, hy - sy) > 3.5) limb(side * (wide / 2 + 1), sy, hx, hy, 5, C.clay, C.shade)
  box(hx - 3.5, hy - 3.5, 7, 7, C.clay); box(hx - 3.5, hy + 2.5, 7, 1, C.shade); box(hx - 3.5, hy - 3.5, 7, 1, C.light)
  if (side > 0) box(hx + 2.5, hy - 2.5, 1, 5, C.shade)
}

const eye = (x: number, y: number, side: -1 | 1, kind: Eyes, p: Pose, t: number): void => {
  const is = kind === 'winkL' ? (side < 0 ? 'happy' : 'open') : kind === 'winkR' ? (side > 0 ? 'happy' : 'open') : kind
  if (is === 'happy') return stamp(HAPPY, x, y - 2)
  if (is === 'hearts') return stamp(HEART, x, y - 2 + (Math.floor(t / 8) % 2))
  if (is === 'stars') return stamp(STAR, x, y - 3)
  if (is === 'squeeze') return stamp(SQUEEZE, x, y - 2, side > 0)
  if (is === 'dizzy') return stamp(DIZZY[Math.floor(t / 4) % 2] ?? DIZZY[0], x, y - 3, side > 0)
  const s = 5 + p.big
  const lid = clamp(p.lid, 0, 1)
  if (lid < 0.22) return box(x - 3, y + 1, 6, 1.5, C.ink)
  const h = Math.max(2, (s + 1) * lid)
  const top = y + s / 2 - h + 0.5
  box(x - s / 2, top, s, h, C.ink)
  if (lid > 0.45) {
    const glint = p.big > 1.5 || is === 'teary' ? 3 : 2
    box(x - s / 2 + 1, top + 1, glint, Math.min(glint, h - 2), C.white)
    if (h > 4) box(x + s / 2 - 2, top + h - 2, 1, 1, is === 'teary' ? C.white : '#8d6f68')
  }
  if (is === 'teary') box(x - s / 2, top + h - 1, s, 1.5, C.sky)
  if (lid < 0.8 && p.brow === 0) box(x - s / 2 - 0.5, top - 1, s + 1, 1, C.shade)
  // Cross, they come down toward the middle. Sad, they go up there instead.
  if (Math.abs(p.brow) > 0.25) {
    const slope = p.brow * 1.6
    for (let i = 0; i < 4; i++) {
      const bx = side < 0 ? x - 4 + i * 2 : x + 2 - i * 2
      const by = top - (p.brow > 0 ? 1 : 2) + (i - 1.5) * slope * 0.6
      if (p.brow > 0) box(bx, top - 1, 2, Math.max(0, by - top + 2), C.clay)
      box(bx, by - 0.5, 2, 1.6, C.brow)
    }
  }
}

export type Person = { key: string; x: number; k: number; pose: Pose; eyes: Eyes; mouth: Mouth; look: Look; t: number; sway: number; puff: number; isHatOn: boolean; hatUp: number; hatTilt: number }
/** Where his hat rests, on the stage. */
export const hatSeat = (a: Person): readonly [number, number] => {
  const f = frameOf(a.pose)

  return [a.x + f.lean * a.k, GROUND - a.pose.up * a.k + (f.top + 1) * a.k]
}
export const drawHat = (key: string, id: string, x: number, y: number, k: number, t: number, sway: number, tilt: number, wide = 1): void => {
  const hat = HATS[id]
  if (hat !== undefined) at(x, y, k, () => layer(`${key}-hat`, () => stretched(wide, () => hat.draw(t, clamp(sway, -5, 5)))), tilt, 0, 30)
}

/** Draws him, or a mini, who is him but smaller. `held` is what is in his hands, in front of his body and behind his fingers. */
export const drawPerson = (a: Person, held?: () => void): void => {
  const { pose: p, k } = a
  const f = frameOf(p)
  const legs = -f.top - f.tall
  const sway = clamp(a.sway, -5, 5)
  const isBack = Math.abs(p.turn) > 26
  const front = (x: number): boolean => Math.abs(x) < f.wide / 2 - 2
  // Hands above his head go in front of his hat, whatever its brim.
  const isHigh = (y: number): boolean => y < f.top + 6
  const across = (f.wide + a.puff * 2) / 40
  at(a.x, GROUND - p.up * k, k, () => layer(a.key, () => {
    const neck = a.look.neck === undefined ? undefined : NECKS[a.look.neck]
    const lean = (draw: () => void): void => at(0, 0, 1, draw, p.lean, -legs, f.tall)
    if (!isBack) lean(() => at(0, f.mid + 6, 1, () => stretched(across, () => neck?.behind?.(a.t, sway)), p.lean, -legs - f.mid - 6, f.tall))
    ;[-17.5, -7.5, 7.5, 17.5].forEach((x, i) => leg(x * p.wide, i, p))
    const handLean = p.lean * 0.5
    if (!front(p.lx) && !isHigh(p.ly)) arm(-1, p.lx + handLean, p.ly, f.mid, f.wide, false)
    if (!front(p.rx) && !isHigh(p.ry)) arm(1, p.rx + handLean, p.ry, f.mid, f.wide, false)
    lean(() => {
      const w = f.wide + a.puff * 2
      const [l, t] = [-w / 2, f.top]
      box(l + 1, t, w - 2, f.tall, C.clay); box(l, t + 1, w, f.tall - 2, C.clay)
      box(l + 1, t, w - 2, 1.5, C.light); box(l, t + 1, 1, f.tall * 0.55, C.light); box(l + 2, t + 2, 5, 1, C.light)
      box(l + w - 2, t + 2, 2, f.tall - 3, C.shade); box(l + 1, t + f.tall - 2.5, w - 2, 2.5, C.shade)
      const eyeY = t + f.tall * 0.26 + p.lookY
      const mid = p.turn + p.lookX
      if (!isBack) {
        const edge = pen.x
        between(Math.round(edge + (l + 1) * pen.k + p.lean * k * 0.6), Math.round(edge + (l + w - 1) * pen.k + p.lean * k * 0.8), () => {
          if (p.blush > 0.15) [-1, 1].forEach(s => { box(mid + s * 14.5 - 3, eyeY + 5.5, 6, 2, p.blush > 0.6 ? C.blush : '#e4826a'); if (p.blush > 0.8) box(mid + s * 14.5 - 2, eyeY + 7.5, 4, 1, C.blush) })
          // Turned to one side, the eye that is further away stops short of the edge, until he turns his back.
          const edgeOf = f.wide / 2 - 4
          const far = Math.abs(p.turn) > 12
          const [left, right] = far ? [mid - 12.5, mid + 12.5] : [clamp(mid - 12.5, -edgeOf, edgeOf - 20), clamp(mid + 12.5, 20 - edgeOf, edgeOf)]
          eye(left, eyeY, -1, a.eyes, p, a.t); eye(right, eyeY, 1, a.eyes, p, a.t)
          if (a.mouth !== '') stamp(MOUTHS[a.mouth], mid, eyeY + 4)
          const face = a.look.face === undefined ? undefined : FACES[a.look.face]
          if (face !== undefined) at(0, eyeY, 1, () => face.draw(a.t, sway, left, right), p.lean, -legs - eyeY, f.tall)
        })
      }
      const wears = isBack ? (neck?.behind ?? neck?.draw) : neck?.draw
      if (wears !== undefined) at(0, f.mid + 6, 1, () => stretched(across, () => wears(a.t, sway)), p.lean, -legs - f.mid - 6, f.tall)
    })
  }))
  if (a.isHatOn && a.look.hat !== undefined) {
    const [hx, hy] = hatSeat(a)
    drawHat(a.key, a.look.hat, hx, hy - a.hatUp * k, k, a.t, sway, p.lean + a.hatTilt * 2, across)
  }
  at(a.x, GROUND - p.up * k, k, () => layer(`${a.key}-hands`, () => {
    held?.()
    if (!front(p.lx) && isHigh(p.ly)) arm(-1, p.lx + p.lean * 0.5, p.ly, f.mid, f.wide, false)
    if (!front(p.rx) && isHigh(p.ry)) arm(1, p.rx + p.lean * 0.5, p.ry, f.mid, f.wide, false)
    if (front(p.lx)) arm(-1, p.lx + p.lean * 0.5, p.ly, f.mid, f.wide, true)
    if (front(p.rx)) arm(1, p.rx + p.lean * 0.5, p.ry, f.mid, f.wide, true)
  }))
}
