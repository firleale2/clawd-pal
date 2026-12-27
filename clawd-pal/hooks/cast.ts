import { arc, at, box, C, clamp, GROUND, hash, layer, mix, sprite, stamp } from './art'
import { drawPerson, frameOf, hatSeat, drawHat, REST } from './rig'
import type { Eyes, Mouth, Person, Pose } from './rig'
import type { Look } from './look'
import { HATS } from './look'

/** Small things that fly about: hearts, sparks, letters and the like. */
export type Bit = { kind: string; x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; ink: string }
const BITS: Readonly<Record<string, ReturnType<typeof sprite>>> = {
  heart: sprite('.ww.ww.', 'wwwwwww', 'wwwwwww', '.wwwww.', '..www..', '...w...'), small: sprite('w.w', 'www', '.w.'), star: sprite('..w..', '.www.', 'wwwww', '.www.', '..w..'), spark: sprite('.w.', 'www', '.w.'),
  note: sprite('..www', '..w.w', '..w..', 'www..', 'ww...'), z: sprite('wwww', '..w.', '.w..', 'wwww'), Z: sprite('wwwwww', '....w.', '...w..', '..w...', 'wwwwww'), bang: sprite('ww', 'ww', 'ww', 'ww', '..', 'ww'),
  what: sprite('.www.', 'w..ww', '..ww.', '..w..', '.....', '..w..'), anger: sprite('.w..w.', 'ww..ww', '......', '......', 'ww..ww', '.w..w.'), drop: sprite('.w.', 'www', 'www', '.w.'), puff: sprite('.ww.', 'wwww', 'wwww', '.ww.'), dust: sprite('ww', 'ww'), brace: sprite('.ww', '.w.', 'w..', '.w.', '.ww'), semi: sprite('ww', 'ww', '..', 'ww', '.w'),
}
export const drawBits = (bits: readonly Bit[], p: number): void => {
  for (const one of bits) {
    const b = { ...one, x: one.x - one.vx * (1 - p), y: one.y - one.vy * (1 - p) }
    const left = b.life - b.age
    if (left < 8 && b.age % 2 === 1) continue
    if (b.kind === 'confetti') { const thin = Math.floor(b.age / 3 + b.vx * 9) % 2 === 0; box(b.x, b.y, thin ? 1 : 3, 2, b.ink); continue }
    const s = BITS[b.kind]
    if (s !== undefined) stamp(s, b.x + (b.kind === 'heart' || b.kind === 'z' || b.kind === 'Z' ? Math.sin(b.age / 6) * 2 : 0), b.y, false, b.ink)
  }
}

export type HatState = { mode: 'on' | 'held' | 'air' | 'down'; x: number; y: number; vx: number; vy: number; tilt: number }
type Draw = () => void

/** What moves by itself: how hard each part of him is pulled to where it should be, and how much of its speed it keeps. */
const FEEL: Readonly<Record<keyof Pose, readonly [number, number]>> = {
  up: [0.7, 0.05], wide: [0.34, 0.6], tall: [0.34, 0.6], lean: [0.2, 0.7], turn: [0.3, 0.5], lookX: [0.4, 0.4], lookY: [0.4, 0.4], lid: [0.6, 0.15], big: [0.45, 0.45], brow: [0.35, 0.5], blush: [0.12, 0.5],
  lx: [0.38, 0.52], ly: [0.38, 0.52], rx: [0.38, 0.52], ry: [0.38, 0.52], sit: [0.3, 0.5], step: [1, 0], stride: [0.4, 0.3],
}
const KEYS = Object.keys(REST) as (keyof Pose)[]

/** Him or a mini: how he is, how he wants to be, and everything that hangs, sways or falls off him. */
export class Actor implements Person {
  pose: Pose = { ...REST }
  private speed: Pose = Object.fromEntries(KEYS.map(key => [key, 0])) as Pose
  want: Pose = { ...REST }
  eyes: Eyes = 'open'
  mouth: Mouth = ''
  puff = 0
  sway = 0
  private swing = 0
  hatUp = 0
  hatTilt = 0
  private hatV = 0
  t = 0
  /** How long he has been doing what he is doing, in frames, and what that is. */
  doing = ''
  since = 0
  hat: HatState = { mode: 'on', x: 0, y: 0, vx: 0, vy: 0, tilt: 0 }
  look: Look = {}
  back: Draw[] = []
  front: Draw[] = []
  held: Draw | undefined
  fall = 0
  drift = 0
  private blinkAt = 60 + Math.random() * 90
  private lastX: number
  x: number
  readonly k: number
  home: number
  readonly key: string
  constructor(x: number, k: number, home: number, key: string) { this.key = key; this.x = x; this.k = k; this.home = home; this.lastX = x }
  get isHatOn(): boolean { return this.hat.mode === 'on' }
  get isMini(): boolean { return this.k < 1 }

  /** Starts over what he wants to look like, before whatever he is doing has its say. */
  ready(doing: string): void {
    if (this.doing !== doing) { this.doing = doing; this.since = 0 }
    this.want = { ...REST, step: this.pose.step }
    this.eyes = 'open'; this.mouth = ''; this.puff = 0
    this.back = []; this.front = []; this.held = undefined
  }
  /** Where a hand goes, from the middle of his feet. `both` go to the same place on either side. */
  hand(side: 'l' | 'r' | 'both', x: number, y: number): void {
    if (side !== 'l') { this.want.rx = x; this.want.ry = y }
    if (side !== 'r') { this.want.lx = side === 'both' ? -x : x; this.want.ly = y }
  }
  /** Walks there, a few pixels a frame. Answers whether he has arrived. */
  go(x: number, speed = 1.4): boolean {
    const by = x - this.x
    // The further he has to go, the more he hurries.
    const fast = Math.min(14, Math.max(speed, (Math.abs(by) - 90) * 0.05))
    const step = clamp(by, -fast * this.k, fast * this.k)
    this.x += step
    this.want.step = this.pose.step + Math.min(1.1, (Math.abs(step) / this.k) * 0.33)
    const isThere = Math.abs(by) < 1
    if (!isThere) { this.want.stride = 1; this.want.turn += Math.sign(by) * 5; this.want.lean += Math.sign(by) * speed; this.want.up += Math.abs(Math.sin(this.want.step)) * 1.6 }

    return isThere
  }
  /** One hop from one moment to another, with a crouch before it and a soft landing. */
  hop(from: number, to: number, high: number): void {
    const t = this.since
    this.want.up += arc(t, from, to) * high
    if (t >= from - 4 && t < from) { this.want.tall -= 0.14; this.want.wide += 0.1 }
    if (t > from && t < (from + to) / 2) { this.want.tall += 0.1; this.want.wide -= 0.07 }
    if (t >= to && t < to + 4) { this.want.tall -= 0.16; this.want.wide += 0.12 }
  }
  private was = { pose: this.pose, x: 0, sway: 0, hatUp: 0, hatTilt: 0, hatX: 0, hatY: 0, isNew: true }
  /** Keeps how things are, before they move on. */
  /** What was so far to the right is now here: nothing moves on the screen. */
  shift(by: number): void { this.x += by; this.lastX += by; this.hat.x += by; this.was.x += by; this.was.hatX += by }
  mark(): void { this.was = { pose: { ...this.pose }, x: this.x, sway: this.sway, hatUp: this.hatUp, hatTilt: this.hatTilt, hatX: this.hat.x, hatY: this.hat.y, isNew: false } }
  /** Draws him some of the way between the last step and this one, so that he moves as smoothly as the screen can show. */
  between(p: number, draw: () => void): void {
    const { was, pose, x, sway, hatUp, hatTilt, hat } = this
    if (was.isNew || p >= 1) return draw()
    const { x: hatX, y: hatY } = hat
    const now = { ...pose }
    for (const key of KEYS) if (key !== 'lid') now[key] = mix(was.pose[key], pose[key], p)
    Object.assign(this, { pose: now, x: mix(was.x, x, p), sway: mix(was.sway, sway, p), hatUp: mix(was.hatUp, hatUp, p), hatTilt: mix(was.hatTilt, hatTilt, p) })
    if (hat.mode === 'held' || hat.mode === 'air') { hat.x = mix(was.hatX, hatX, p); hat.y = mix(was.hatY, hatY, p) }
    draw()
    Object.assign(this, { pose, x, sway, hatUp, hatTilt }); hat.x = hatX; hat.y = hatY
  }
  /** Lets everything catch up with what he wants. */
  settle(): void {
    this.t += 1; this.since += 1
    const { pose, speed, want } = this
    const before = { up: pose.up, lean: pose.lean }
    const shut = this.t > this.blinkAt ? 0 : 1
    if (this.t > this.blinkAt + 3) this.blinkAt = this.t + (Math.random() < 0.2 ? 6 : 60 + Math.random() * 110)
    for (const key of KEYS) {
      const [pull, keep] = FEEL[key]
      const to = key === 'lid' ? Math.min(want.lid, shut) : want[key]
      speed[key] = speed[key] * keep + (to - pose[key]) * pull
      pose[key] += speed[key]
    }
    pose.step = want.step; pose.wide = clamp(pose.wide, 0.7, 1.4); pose.tall = clamp(pose.tall, 0.5, 1.4); pose.blush = clamp(pose.blush, 0, 1)
    const moved = (this.x - this.lastX) / this.k
    this.lastX = this.x
    this.swing = this.swing * 0.8 + (-moved * 1.3 - (pose.lean - before.lean) * 0.7 - (pose.up - before.up) * 0.25 - this.sway) * 0.22
    this.sway = clamp(this.sway + this.swing, -6, 6)
    // It comes down slower than he does, so it lifts off his head for a moment at the top of a jump.
    const rose = pose.up - before.up
    this.hatV = this.hatUp <= 0 ? Math.max(0, rose * 0.55) : this.hatV - 0.42
    this.hatUp = clamp(this.hatUp + this.hatV - (this.hatUp > 0 || this.hatV > 0 ? rose * 0.7 : 0), 0, 7)
    this.hatTilt *= 0.86
  }
  /** The middle of his head, and how high it is, on the stage. */
  get head(): readonly [number, number] { return hatSeat(this) }
  /** A place on him, in his own pixels, on the stage. */
  spot(x: number, y: number): readonly [number, number] { return [this.x + x * this.k, GROUND - this.pose.up * this.k + y * this.k] }
  /** Whether a point on the stage is on his hat, his head, or the rest of him. */
  hit(px: number, py: number): 'hat' | 'eye' | 'head' | 'body' | undefined {
    const [x, y] = [(px - this.x) / this.k, (py - GROUND) / this.k + this.pose.up]
    const f = frameOf(this.pose)
    const slack = this.isMini ? 3 : 1
    if (this.look.hat !== undefined && this.isHatOn && Math.abs(x - f.lean) < 21 && y < f.top + 1 && y > f.top - (HATS[this.look.hat]?.tall ?? 14) - slack) return 'hat'
    if (Math.abs(x) > 31 + slack || y > slack || y < f.top - slack) return undefined
    if (!this.isMini && Math.abs(Math.abs(x - this.pose.turn) - 12.5) < 3.5 && Math.abs(y - (f.top + 9)) < 4) return 'eye'

    return Math.abs(x) < 21 && y < f.top + 17 ? 'head' : 'body'
  }
  draw(): void {
    if (this.back.length > 0) layer(`${this.key}-back`, () => { for (const draw of this.back) draw() })
    drawPerson(this, this.held)
    if (this.front.length > 0) layer(`${this.key}-front`, () => { for (const draw of this.front) draw() })
    const { hat } = this
    if (hat.mode !== 'on' && this.look.hat !== undefined) drawHat(this.key, this.look.hat, hat.x, hat.y, this.k, this.t, hat.vx * -1.5, hat.tilt)
  }
}
/** Draws around his feet, but not bobbing along with him. */
export const byFeet = (a: Actor, draw: Draw): Draw => () => at(a.x, GROUND, a.k, draw)
/** In what he holds: the same, as that is drawn around his middle. */
export const steady = (a: Actor, draw: Draw): Draw => () => at(0, a.pose.up, 1, draw)
export const jitter = (n: number, by: number): number => (hash(n) - 0.5) * by
export { C }
