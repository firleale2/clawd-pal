import type { Closet, Doing, News } from '../types'
import { arc, at, begin, box, C, clamp, ease, GROUND, hash, layer, MINI_WIDE, MOST_MINIS, mix, pen, pick, random, wave, WIDE } from './art'
import type { Layer } from './art'
import { Actor, drawBits, steady } from './cast'
import type { Bit } from './cast'
import { IDLES } from './idles'
import { lookFrom, MINI_HATS, seasonal } from './look'
import { umbrella, laptop, washer } from './props'
import { SCENES } from './work'
import type { Set } from './work'

export type Pointer = { type: 'down' | 'move' | 'up' | 'enter' | 'leave'; x: number; y: number; button?: 'left' | 'middle' | 'right' }

/** Something that takes him away from his work for a while: being petted, poked, carried about, or robbed of his hat. */
type Mind = {
  react?: { kind: string; t: number } | undefined
  chase?: { step: 'shock' | 'stalk' | 'crouch' | 'jump' | 'land' | 'stomp' | 'plead' | 'sulk' | 'proud' | 'catch' | 'fetch'; t: number; tries: number; rounds: number; v: number } | undefined
  carried?: { t: number } | undefined
  falling?: { v: number; from: number; by: number; t?: number; isMoved?: boolean } | undefined
  pets: number
  clicks: number[]
  /** For a mini: what it is up to, and how it went. */
  part: 'comes' | 'works' | 'done' | 'bad' | 'off'
  partAt: number
  id: number
}
const newMind = (id = -1): Mind => ({ pets: 0, clicks: [], part: 'comes', partAt: 0, id })

const SLEEPS_AFTER = 5 * 60 * 30
/** He stays with one kind of work for at least this long, in frames, or quick tools would have him flit about. */
const LEAST = 38
const GRAVITY = 1.05
/** From here on up, in pixels, he comes down with an umbrella. */
const FAR_UP = 90
/** How high the top of his reach is when he stands on his toes, in his own pixels. */
const REACH = 52
const REACTS: Readonly<Record<string, number>> = { wave: 56, giggle: 44, kiss: 60, boing: 36, poke: 50, dizzy: 110, faint: 130, oops: 64, praise: 100, rocket: 130, passed: 70, back: 90, missed: 130, boop: 54, dusts: 46, wake: 40 }
/** Those that never keep him from his work for long. */
const PASSING = /^(oops|rocket|passed)$/

/** How close to the ends of the message box his stage may come, in pixels. */
const EDGE = 12
export type Reach = { left: number; right: number; boxLeft: number; boxRight: number; words: number }

/** Everything on his bit of the message box, one frame after another. Knows nothing of Claude Code or of the screen. */
export class Stage implements Set {
  him = new Actor(64, 1, 64, 'him')
  private mind = newMind()
  minis: { a: Actor; m: Mind }[] = []
  bits: Bit[] = []
  t = 0
  level = 0
  knock = 0
  isBig = false
  private set = ''
  private scene = 'idle'
  private sceneAt = 0
  private doing: Doing = { act: 'idle', helpers: [], cut: [], shell: 'none', news: [], mood: 0 }
  private seen = 0
  private isNew = true
  private party: { kind: 'done' | 'big'; t: number } | undefined
  private idle: string | undefined
  private nextIdle = 60
  private last: string[] = []
  private quiet = 0
  private pointer: { x: number; y: number; isIn: boolean; still: number } = { x: 0, y: 0, isIn: false, still: 0 }
  private grab: { who: Actor; m: Mind; what: 'hat' | 'body'; dx: number; dy: number; x: number; y: number; moved: number; button: string } | undefined
  private closet: Closet = { outfit: null, minis: 'mixed', size: 1, favourites: [], spot: 0 }
  private awayAt: number | undefined
  room = 0
  onWardrobe: () => void = () => undefined
  onSpot: (spot: number) => void = () => undefined
  /** Where the chat and the message box begin and end, counted from his usual corner. Without it there is just the stage. */
  private reach: Reach | undefined
  /** How far his whole stage has moved from there, in whole pixels, and that as a part of how far it can go. */
  base = 0
  private spot = 0
  private heardSpot: number | undefined
  hour = new Date().getHours()

  get hasMinis(): boolean { return this.minis.length > 0 }
  get mood(): number { return this.doing.mood }
  /** The edges of the chat, and of the box he stands on, from where his stage is now. */
  get left(): number { return (this.reach?.left ?? -this.room * MINI_WIDE) - this.base }
  get right(): number { return (this.reach?.right ?? WIDE) - this.base }
  private get boxLeft(): number { return (this.reach?.boxLeft ?? -this.room * MINI_WIDE) - this.base }
  private get boxRight(): number { return (this.reach?.boxRight ?? WIDE) - this.base }
  private get furthest(): number { return this.reach === undefined ? 0 : Math.min(0, Math.ceil(this.reach.boxLeft + EDGE)) }
  /** Where minis can sit: to his left as long as there is room, then to his right. */
  private get seats(): number[] {
    if (this.reach === undefined) return Array.from({ length: this.room }, (_, i) => -24 - i * MINI_WIDE)
    // At the left end the app has words of its own, which only he himself may cover.
    const lefts = Math.max(0, Math.floor((-this.boxLeft - this.reach.words) / MINI_WIDE))
    const rights = Math.max(0, Math.floor((this.boxRight - WIDE - EDGE) / MINI_WIDE))
    return [...Array.from({ length: lefts }, (_, i) => -24 - i * MINI_WIDE), ...Array.from({ length: rights }, (_, i) => WIDE + 26 + i * MINI_WIDE)].slice(0, MOST_MINIS)
  }
  /** The chat got another width. He stays at the same part of it. */
  fits(reach: Reach): void {
    this.reach = reach
    this.base = Math.round(this.spot * this.furthest) + 0
    this.reseat()
  }
  private reseat(): void {
    const { seats } = this
    this.minis = this.minis.filter((_, i) => i < seats.length)
    this.minis.forEach(({ a }, i) => { a.home = seats[i] ?? a.home })
  }
  /** His stage moves to somewhere else, and everyone on it stays where they are on the screen until they walk over. */
  private moves(to: number): void {
    const base = Math.round(clamp(to, this.furthest, 0)) + 0
    const by = this.base - base
    this.base = base
    this.spot = this.furthest === 0 ? this.spot : base / this.furthest
    if (by === 0) return
    for (const a of [this.him, ...this.minis.map(one => one.a)]) a.shift(by)
    for (const b of this.bits) b.x += by
    this.pointer.x += by
    if (this.grab !== undefined) this.grab.x += by
    this.reseat()
  }
  get isAsleep(): boolean { return this.scene === 'idle' && this.quiet > (this.hour >= 23 || this.hour < 6 ? SLEEPS_AFTER / 3 : SLEEPS_AFTER) && this.mind.chase === undefined && this.mind.carried === undefined && this.mind.falling === undefined }

  emit(kind: string, x: number, y: number, ink: string, more: { vx?: number; vy?: number; g?: number; life?: number } = {}): void {
    if (this.bits.length < 44) this.bits.push({ kind, x, y, vx: more.vx ?? 0, vy: more.vy ?? -0.4, g: more.g ?? 0, age: 0, life: more.life ?? 32, ink })
  }

  // ---- What it is told ----

  private told = ''
  /** Whether any of this is something it hasn't heard yet. */
  isNewsTo(doing: Doing, closet: Closet, room: number): boolean {
    const all = JSON.stringify([doing, closet, room])
    if (all === this.told) return false
    this.told = all

    return true
  }
  /** The room above the usual stage, up to where the app cuts him off. */
  sky = 0
  get scale(): number { return this.closet.size }

  hear(doing: Doing, closet: Closet, room: number): void {
    this.doing = doing; this.closet = closet; this.room = room
    // Only a place that is news counts: he may have been moved again since this was sent.
    if (closet.spot !== this.heardSpot) {
      const isFirst = this.heardSpot === undefined
      this.heardSpot = closet.spot
      if (Math.abs(closet.spot - this.spot) > 0.001) { this.spot = closet.spot; if (isFirst) { this.base = Math.round(this.spot * this.furthest) + 0 } else this.moves(this.spot * this.furthest) }
    }
    // What happened before he was here is old news.
    if (this.isNew) { this.isNew = false; this.seen = Math.max(0, ...doing.news.map(({ id }) => id)); this.enter() }
    for (const one of doing.news) if (one.id > this.seen) { this.seen = one.id; this.react(one) }
    if (doing.act !== 'idle') this.quiet = 0
    const cut = new Map(doing.cut.map(({ id, how }) => [id, how]))
    doing.helpers.forEach(id => {
      const there = this.minis.find(({ m }) => m.id === id)
      if (there !== undefined) { if (there.m.part !== 'comes' && there.m.part !== 'works') { there.m.part = 'works'; there.m.partAt = there.a.t } } else {
        const taken = this.minis.map(({ a }) => a.home)
        const home = this.seats.slice(0, MOST_MINIS).find(x => !taken.includes(x))
        if (home !== undefined) { const a = new Actor(home, 0.6, home, `mini-${id}`); a.pose.up = -60; this.minis.push({ a, m: newMind(id) }) }
      }
    })
    for (const { a, m } of this.minis) if (!doing.helpers.includes(m.id) && (m.part === 'comes' || m.part === 'works')) { m.part = cut.get(m.id) ?? 'done'; m.partAt = a.t }
    const { seats } = this
    this.minis = this.minis.filter(({ a }) => seats.includes(a.home))
  }
  private enter(): void { this.him.pose.up = -56; this.mind.react = { kind: 'back', t: 0 } }
  private react({ kind }: News): void {
    this.quiet = 0
    if (kind === 'done' || kind === 'big') { this.party = { kind, t: 0 }; return }
    if (this.mind.chase === undefined && this.mind.carried === undefined) this.mind.react = { kind, t: 0 }
  }
  /** The window got the focus, or lost it. */
  focus(isIn: boolean, now: number): void {
    if (!isIn) { this.awayAt ??= now; return }
    const gone = this.awayAt === undefined ? 0 : now - this.awayAt
    this.awayAt = undefined
    if (gone < 5 * 60_000 || this.doing.act !== 'idle' || this.mind.chase !== undefined) return
    this.quiet = 0; this.mind.react = { kind: gone > 45 * 60_000 ? 'missed' : 'back', t: 0 }
  }

  // ---- The pointer ----

  private find(x: number, y: number): { who: Actor; m: Mind; what: 'hat' | 'eye' | 'head' | 'body' } | undefined {
    const here = this.him.hit(x, y)
    if (here !== undefined) return { who: this.him, m: this.mind, what: here }
    for (const { a, m } of this.minis) { const what = a.hit(x, y); if (what !== undefined) return { who: a, m, what } }
    // A hat that lies about or falls can be picked up again.
    for (const one of [{ a: this.him, m: this.mind }, ...this.minis]) if (one.a.hat.mode !== 'on' && Math.abs(x - one.a.hat.x) < 20 * one.a.k && y < one.a.hat.y + 4 && y > one.a.hat.y - 20 * one.a.k) return { who: one.a, m: one.m, what: 'hat' }

    return undefined
  }
  touch(e: Pointer): void {
    const p = this.pointer
    if (e.type === 'leave') { p.isIn = false; return }
    if (e.type === 'enter') { p.isIn = true; return }
    const moved = Math.hypot(e.x - p.x, e.y - p.y)
    const isFirst = !p.isIn
    Object.assign(p, { x: e.x, y: e.y, isIn: true, still: 0 })
    if (e.type === 'down') return this.press(e)
    const { grab } = this
    if (e.type === 'up') {
      this.grab = undefined
      if (grab === undefined) return
      if (grab.moved < 5) return this.click(grab.who, grab.m, grab.what === 'hat' ? 'hat' : (grab.who.hit(e.x, e.y) ?? 'body'))
      if (grab.what === 'hat' && grab.who.hat.mode === 'held') { grab.who.hat.mode = 'air'; grab.who.hat.vx = clamp(grab.who.hat.vx, -3, 3); grab.who.hat.vy = 0; if (grab.m.chase !== undefined) this.step(grab.m, 'catch') }
      if (grab.what === 'body' && grab.m.carried !== undefined) { grab.m.carried = undefined; grab.m.falling = { v: 0, from: grab.who.pose.up, by: clamp(grab.who.drift, -4, 4), isMoved: true } }
      return
    }
    if (grab !== undefined) {
      grab.moved = Math.max(grab.moved, Math.hypot(e.x - grab.x, e.y - grab.y))
      if (grab.moved >= 5) this.lift(grab)
      return
    }
    // Back and forth over his head is petting. Passing over him once isn't.
    if (isFirst || moved < 0.5 || moved > 40) return
    const over = this.find(e.x, e.y)
    if (over !== undefined && over.what !== 'body') { over.m.pets = Math.min(160, over.m.pets + moved); this.quiet = 0 }
  }
  private press(e: Pointer): void {
    const over = this.find(e.x, e.y)
    if (over === undefined) return
    this.quiet = 0
    if (e.button === 'right') return this.onWardrobe()
    if (e.button === 'middle') return
    const { who, m, what } = over
    const isHat = what === 'hat'
    const [hx, hy] = who.isHatOn ? who.head : [who.hat.x, who.hat.y]
    this.grab = { who, m, what: isHat ? 'hat' : 'body', dx: isHat ? hx - e.x : who.x - e.x, dy: isHat ? hy - e.y : GROUND - who.pose.up - e.y, x: e.x, y: e.y, moved: 0, button: 'left' }
  }
  private lift(grab: NonNullable<Stage['grab']>): void {
    const { who, m } = grab
    if (grab.what === 'body') { if (m.carried === undefined) { m.carried = { t: 0 }; m.react = m.falling = undefined; if (m.chase !== undefined && who.isHatOn) m.chase = undefined } return }
    if (who.hat.mode === 'held') return
    const [x, y] = who.isHatOn ? who.head : [who.hat.x, who.hat.y]
    const isNew = who.isHatOn
    who.hat = { mode: 'held', x, y, vx: 0, vy: 0, tilt: 0 }
    m.react = undefined
    if (isNew || m.chase === undefined) m.chase = { step: 'shock', t: 0, tries: 0, rounds: 0, v: 0 }; else this.step(m, 'stalk')
  }
  private click(who: Actor, m: Mind, what: 'hat' | 'eye' | 'head' | 'body'): void {
    if (m.chase !== undefined || m.falling !== undefined) return
    if (who === this.him && this.him.doing === 'sleep') { m.react = { kind: 'wake', t: 0 }; return }
    m.clicks = [...m.clicks.filter(at => this.t - at < 80), this.t]
    const n = m.clicks.length
    if (n >= 14) { m.clicks = []; m.react = { kind: 'faint', t: 0 }; return }
    if (m.react?.kind === 'faint') return
    if (n >= 7) { if (m.react?.kind !== 'dizzy') m.react = { kind: 'dizzy', t: 0 }; else m.react.t = Math.min(m.react.t, 12); return }
    m.react = { kind: what === 'hat' ? 'boop' : what === 'eye' ? 'poke' : n > 2 ? 'boing' : pick(['wave', 'giggle', 'kiss', 'boing'].filter(kind => kind !== m.react?.kind)), t: 0 }
  }

  // ---- What takes him away from his work ----

  private step(m: Mind, step: NonNullable<Mind['chase']>['step']): void { if (m.chase !== undefined) { m.chase.step = step; m.chase.t = 0 } }
  private wear(a: Actor, m: Mind, step: 'proud' | undefined): void {
    a.hat.mode = 'on'; a.hatUp = 3; a.hatTilt = clamp((a.hat.x - a.x) * 0.3, -5, 5)
    if (this.grab?.who === a && this.grab.what === 'hat') this.grab = undefined
    if (step === undefined) { m.chase = undefined; m.react = { kind: 'dusts', t: 0 } } else this.step(m, step)
  }
  /** Someone has taken his hat, and he wants it back. */
  private chase(a: Actor, m: Mind): void {
    const c = m.chase
    if (c === undefined) return
    c.t += 1
    const { hat } = a
    const [t, k] = [c.t, a.k]
    const isMine = (): boolean => hat.mode === 'held'
    const high = (GROUND - hat.y) / k
    const dx = hat.x - a.x
    const room = (x: number): number => clamp(x, this.boxLeft + 36 * k, this.boxRight - 36 * k)
    const seeks = (): void => { a.want.lookX = clamp(dx / 7 / k, -4.5, 4.5); a.want.turn = clamp(dx / 5 / k, -6, 6); a.want.lookY = clamp((36 - high) / 8, -3.5, 3) }
    const cross = (by = 1): void => { a.want.brow = by; a.want.blush = 0.75; a.puff = 1; a.mouth = 'pout' }
    const grabs = (): void => { const s = wave(t, 9) * 3; a.hand('r', 17 + clamp(dx / k / 3, -6, 9), -49 + s); a.hand('l', -17 + clamp(dx / k / 3, -9, 6), -49 - s) }
    const reach = (GROUND - a.pose.up * k - REACH * k)
    const canGrab = Math.abs(dx) < 15 * k && hat.y > reach - 3 && hat.y < GROUND - a.pose.up * k - 12 * k

    if (hat.mode === 'air' && c.step !== 'catch' && c.step !== 'shock' && c.step !== 'jump' && c.step !== 'crouch') this.step(m, 'catch')
    if (hat.mode === 'down' && c.step !== 'fetch' && c.step !== 'shock' && c.step !== 'jump') this.step(m, 'fetch')

    if (c.step === 'shock') {
      a.want.big = 3; a.mouth = 'oh'; a.want.lookY = t < 8 ? 0 : -3
      // He pats the top of his head, and it really is gone.
      a.hand('both', 13, t < 6 ? -34 : -46 + Math.abs(wave(t, 9)) * 3); a.hop(1, 9, 7)
      if (t === 2) this.emit('bang', a.x, GROUND - 62 * k, C.red, { vy: -0.4, life: 24 })
      if (t > 24) this.step(m, hat.mode === 'held' ? 'stalk' : hat.mode === 'air' ? 'catch' : 'fetch')
    } else if (c.step === 'stalk') {
      const isUnder = a.go(room(hat.x), 2.7)
      cross(); seeks(); grabs()
      a.want.up += Math.abs(wave(t, 8)) * 1.5
      if (isMine() && canGrab && t > 6) { this.snatch(a, m); return }
      if (t % 30 === 12) this.emit('anger', a.x + 21 * k, GROUND - 46 * k, C.red, { vy: -0.15, life: 20 })
      if ((isUnder || Math.abs(dx) < 9 * k) && t > 10) this.step(m, 'crouch')
    } else if (c.step === 'crouch') {
      cross(); seeks(); a.want.tall = 0.72; a.want.wide = 1.16; a.hand('both', 28, -10); a.want.lean = -clamp(dx / k / 6, -4, 4)
      if (t > 7) { const wants = clamp(high - REACH + (c.tries === 0 && c.rounds === 0 ? random(-16, -7) : random(-21, -6) + c.tries * 2.2), 9, 40); c.v = Math.sqrt(2 * GRAVITY * wants); a.fall = 0; this.step(m, 'jump'); for (const s of [-1, 1]) this.emit('puff', a.x + s * 18 * k, GROUND - 3, C.page, { vx: s * 0.7, vy: -0.2, life: 12 }) }
    } else if (c.step === 'jump') {
      a.fall += c.v; c.v -= GRAVITY
      a.x = room(a.x + clamp(dx * 0.1, -1.8, 1.8)); seeks(); cross()
      a.want.up = a.fall; a.pose.up = a.fall; a.want.tall = c.v > 0 ? 1.15 : 1; a.want.wide = c.v > 0 ? 0.9 : 1; a.want.stride = 1; a.want.step = t * 0.9
      grabs(); if (c.v > -2) a.want.brow = 0.6
      if (canGrab && c.v < 5) { this.snatch(a, m); return }
      if (a.fall <= 0) { a.fall = 0; a.want.up = 0; a.pose.up = 0; c.tries += 1; this.step(m, 'land') }
    } else if (c.step === 'land') {
      cross(); seeks(); a.want.tall = t < 5 ? 0.7 : 1; a.want.wide = t < 5 ? 1.2 : 1; a.hand('both', 28, -14)
      if (t === 1) for (const s of [-1, 1]) this.emit('puff', a.x + s * 22 * k, GROUND - 3, C.page, { vx: s * 0.9, vy: -0.3, life: 14 })
      if (t > 8) this.step(m, c.tries >= 5 ? 'plead' : c.tries % 2 === 0 ? 'stomp' : 'stalk')
    } else if (c.step === 'stomp') {
      // This is not funny.
      cross(1.3); seeks(); a.want.up = Math.abs(wave(t, 10)) * 3; a.want.stride = 1; a.want.step = t * 0.63; a.hand('both', 27, -16 + wave(t, 5) * 5); a.want.lean = wave(t, 10) * 2
      if (t % 10 === 5) { this.emit('puff', a.x + (t % 20 === 5 ? 26 : -26) * k, GROUND - 40 * k, C.white, { vx: t % 20 === 5 ? 0.8 : -0.8, vy: -0.7, life: 18 }) }
      if (t === 8) this.emit('anger', a.x + 20 * k, GROUND - 48 * k, C.red, { vy: -0.1, life: 26 })
      if (t > 34) this.step(m, 'stalk')
    } else if (c.step === 'plead') {
      seeks(); a.want.brow = -1; a.eyes = 'teary'; a.want.big = 2; a.mouth = 'wobble'; a.want.tall = 0.94 + Math.abs(wave(t, 18)) * 0.05; a.hand('both', 9, -17)
      if (t % 34 === 20) this.emit('drop', a.x + 13 * k, GROUND - 28 * k, C.sky, { vy: 0.1, g: 0.05, life: 24 })
      if (isMine() && canGrab && t > 20) { this.snatch(a, m); return }
      if (t > 105) { c.tries = 0; c.rounds += 1; this.step(m, c.rounds % 2 === 0 ? 'sulk' : 'stalk') }
    } else if (c.step === 'sulk') {
      // Fine. Keep it. (He does look, though.)
      const peeks = t % 60 > 44
      a.want.sit = 1; a.want.turn = peeks ? -9 : 40; a.want.lookX = peeks ? -2 : 0; a.want.brow = 0.8; a.want.tall = 0.95
      if (t % 45 === 10) this.emit('puff', a.x + 18 * k, GROUND - 34 * k, C.white, { vx: 0.5, vy: -0.5, life: 20 })
      if (isMine() && Math.abs(dx) < 18 * k && high < 44 && t > 16) { this.snatch(a, m); return }
      if (t > 130) this.step(m, 'stalk')
    } else if (c.step === 'catch') {
      if (hat.mode === 'held') { this.step(m, 'stalk'); return }
      seeks(); a.want.big = 1.5; a.mouth = 'oh'; a.go(room(hat.x), 3.2); a.hand('both', 20, -47)
      const [, seat] = a.head
      if (hat.mode === 'air' && hat.vy > 0 && Math.abs(hat.x - a.x) < 12 * k && hat.y >= seat - 2) { this.wear(a, m, undefined); this.emit('star', a.x, seat - 14 * k, C.gold); return }
    } else if (c.step === 'fetch') {
      if (hat.mode === 'held') { this.step(m, 'stalk'); return }
      seeks(); a.want.lookY = 3; a.want.brow = 0.4; a.mouth = 'flat'
      const side = dx >= 0 ? 1 : -1
      if (a.go(room(hat.x - side * 24 * k), 2.2)) { c.v += 1; a.want.lean = side * 7; a.want.tall = 0.86; a.hand(side > 0 ? 'r' : 'l', side * 27, -6); if (c.v > 14) { this.wear(a, m, undefined) } } else c.v = 0
    } else {
      // Mine! Both hands on it, and his nose in the air.
      const isOver = t > 58
      a.want.turn = this.pointer.x > a.x ? -3 : 3; a.want.lean = isOver ? 0 : this.pointer.x > a.x ? -3 : 3
      if (!isOver) { a.hand('both', 18, -44 + (t < 14 ? wave(t, 7) * 2 : 0)); a.eyes = t < 16 ? 'squeeze' : 'open'; a.want.brow = 0.9; a.want.lid = t > 40 ? 0 : 0.7; a.puff = 1; a.mouth = 'pout'; a.want.blush = 0.8 } else { a.eyes = 'happy'; a.mouth = 'cat'; a.want.blush = 1; a.want.up = Math.abs(wave(t, 12)) * 2 }
      if (t === 18) this.emit('puff', a.x + (this.pointer.x > a.x ? -26 : 26) * k, GROUND - 32 * k, C.white, { vx: this.pointer.x > a.x ? -0.6 : 0.6, vy: -0.4, life: 18 })
      if (t > 84) m.chase = undefined
    }
  }
  /** Got it! What was holding it has nothing left to hold. */
  private snatch(a: Actor, m: Mind): void {
    for (let i = 0; i < 6; i++) this.emit(i % 2 ? 'star' : 'spark', a.hat.x, a.hat.y - 6, i % 3 ? C.gold : C.white, { vx: (i - 2.5) * 0.7, vy: -1.2 - hash(i), g: 0.09, life: 22 })
    this.wear(a, m, 'proud')
    if (a.fall > 1) { m.falling = { v: 0, from: 0, by: 0 } }
  }

  private hats(a: Actor): void {
    const { hat } = a
    if (hat.mode === 'held' && this.grab?.who === a) {
      const [x, y] = [clamp(this.pointer.x + this.grab.dx, this.boxLeft + 27 * a.k, this.boxRight - 27 * a.k), clamp(this.pointer.y + this.grab.dy, GROUND - 78 * a.k, GROUND - 2)]
      const nx = mix(hat.x, x, 0.85)
      hat.vx = mix(hat.vx, nx - hat.x, 0.5); hat.x = nx; hat.y = mix(hat.y, y, 0.85); hat.tilt = clamp(-hat.vx * 1.2, -8, 8)
    } else if (hat.mode === 'held') hat.mode = 'air'
    if (hat.mode === 'air') {
      // It sails down, from side to side.
      hat.vy = Math.min(2.1, hat.vy + 0.16); hat.vx *= 0.96
      hat.x = clamp(hat.x + hat.vx + (hat.vy > 0.8 ? wave(this.t, 34) * 0.8 : 0), this.boxLeft + 27 * a.k, this.boxRight - 27 * a.k); hat.y += hat.vy; hat.tilt = wave(this.t, 34) * 5
      if (hat.y >= GROUND) { hat.y = GROUND; hat.mode = 'down'; hat.tilt = 0; hat.vx = 0; for (const s of [-1, 1]) this.emit('puff', hat.x + s * 14 * a.k, GROUND - 3, C.page, { vx: s * 0.5, vy: -0.2, life: 10 }) }
    }
  }

  private carried(a: Actor, m: Mind): void {
    const { grab } = this
    const c = m.carried
    if (c === undefined) return
    if (grab?.who !== a) { m.carried = undefined; m.falling = { v: 0, from: a.pose.up, by: 0, isMoved: true }; return }
    c.t += 1
    const x = clamp(this.pointer.x + grab.dx, this.left + 38 * a.k, this.right - 38 * a.k)
    // All the way up, but with his hat still on the screen.
    const up = clamp(GROUND - this.pointer.y - grab.dy, 0, Math.max(24, GROUND + this.sky - 104 * a.k)) / a.k
    a.drift = mix(a.drift, x - a.x, 0.4); a.x = mix(a.x, x, 0.8)
    a.want.up = Math.max(4, up); a.pose.up = mix(a.pose.up, a.want.up, 0.7); a.want.lean = clamp(-a.drift * 2.2, -9, 9); a.want.tall = 1.08; a.want.wide = 0.95; a.want.stride = 1; a.want.step = c.t * (c.t < 50 ? 0.8 : 0.35)
    if (c.t < 45) { a.want.big = 2.5; a.mouth = 'oh'; a.hand('both', 27, -30 + wave(c.t, 8) * 8) } else { a.eyes = Math.abs(a.drift) > 2 ? 'squeeze' : 'happy'; a.mouth = 'grin'; a.want.blush = 0.9; a.hand('both', 28, -36 + wave(c.t, 24) * 4) }
    if (Math.abs(a.drift) > 5 && c.t % 12 === 0) this.emit('dust', a.x - a.drift * 3, GROUND - a.pose.up * a.k - 20, C.page, { vy: 0 })
  }
  private falls(a: Actor, m: Mind): void {
    const f = m.falling
    if (f === undefined) return
    f.v += GRAVITY
    const up = a.pose.up - f.v
    // Beside the message box there is nothing to stand on, so he steers for it.
    const safe = clamp(a.x + f.by, this.boxLeft + 38 * a.k, this.boxRight - 38 * a.k)
    a.x = mix(a.x + f.by, safe, up < 24 ? 0.5 : 0.09)
    a.want.big = 2; a.mouth = 'oh'; a.hand('both', 25, -46); a.want.tall = 1.12
    // From high up, he has an umbrella with him.
    if (f.from > FAR_UP) {
      f.t = (f.t ?? 0) + 1
      const open = clamp((f.t - 7) / 6, 0, 1)
      if (open > 0) {
        f.v = Math.min(f.v, mix(3.4, 2.6, open)); f.by *= 0.95
        a.want.big = 0; a.want.tall = 1; a.eyes = 'happy'; a.mouth = 'smile'; a.want.blush = 0.8; a.want.lean = wave(f.t, 46) * 5; a.want.stride = 0.6; a.want.step = f.t * 0.25
        a.hand('l', -25, -26 + wave(f.t, 30) * 4); a.hand('r', 25, -40)
        a.held = () => umbrella(a.pose.rx, a.pose.ry, open)
      }
    }
    if (m.chase?.step === 'proud') { a.mouth = 'grin'; a.eyes = 'happy'; a.hand('both', 15, -44) }
    a.want.up = up; a.pose.up = up
    if (up > 0) return
    // This is where he lives now.
    if (a === this.him && m.chase === undefined && this.reach !== undefined && f.isMoved === true) { this.moves(this.base + a.x - 64); this.onSpot(this.spot) }
    a.want.up = a.pose.up = 0; a.pose.tall = 0.62; a.pose.wide = 1.3; a.fall = 0; m.falling = undefined
    if (f.from > FAR_UP) { a.pose.tall = 0.8; a.pose.wide = 1.15; if (m.chase === undefined) m.react = { kind: 'wave', t: 0 }; this.emit('puff', a.x + 24 * a.k, GROUND - 4, C.white, { vx: 0.5, vy: -0.3, life: 14 }); return }
    for (const s of [-1, 1]) { this.emit('puff', a.x + s * 24 * a.k, GROUND - 4, C.page, { vx: s, vy: -0.3, life: 14 }); this.emit('puff', a.x + s * 16 * a.k, GROUND - 3, C.white, { vx: s * 0.6, vy: -0.6, life: 12 }) }
    if (m.chase === undefined) m.react = { kind: f.from > 30 ? 'dizzy' : 'dusts', t: f.from > 30 ? 50 : 0 }
  }

  private reacts(a: Actor, m: Mind): void {
    const r = m.react
    if (r === undefined) return
    r.t += 1
    a.since = r.t
    const { t } = r
    const k = a.k
    const top = GROUND - 54 * k
    if (r.kind === 'wave') { a.hand('r', 28 + wave(t, 11) * 5, -45); a.eyes = 'happy'; a.mouth = 'grin'; a.want.blush = 0.8; a.want.lean = -3 + wave(t, 22); a.hop(2, 12, 7) }
    if (r.kind === 'giggle') { a.eyes = 'happy'; a.mouth = 'grin'; a.want.blush = 1; a.want.up = Math.abs(wave(t, 9)) * 4; a.want.lean = wave(t, 9) * 3; a.hand('both', 8, -20) }
    if (r.kind === 'kiss') { a.eyes = t > 8 && t < 34 ? 'winkL' : 'happy'; a.hand('r', t < 16 ? 7 : 31, t < 16 ? -26 : -32); a.mouth = t < 16 ? 'oh' : 'smile'; a.want.blush = 1; if (t === 17) this.emit('heart', a.x + 26 * k, GROUND - 34 * k, C.red, { vx: 0.7, vy: -0.8, life: 40 }) }
    if (r.kind === 'boing') { const s = Math.exp(-t / 10) * Math.sin(t * 0.9); a.want.tall = 1 - s * 0.32; a.want.wide = 1 + s * 0.26; a.eyes = t < 9 ? 'squeeze' : 'happy'; a.mouth = t < 9 ? 'wobble' : 'smile'; a.want.blush = 0.8 }
    if (r.kind === 'poke') { const side = this.pointer.x < a.x ? 'l' : 'r'; if (t < 34) { a.eyes = 'squeeze'; a.mouth = 'wobble'; a.want.lean = side === 'l' ? 5 : -5; a.hand(side, side === 'l' ? -14 : 14, -31 + wave(t, 6)) } else { a.want.brow = 0.9; a.mouth = 'pout'; a.want.blush = 0.7 } if (t === 3) this.emit('drop', a.x + (side === 'l' ? -20 : 20) * k, GROUND - 34 * k, C.sky, { vx: side === 'l' ? -0.5 : 0.5, g: 0.08, life: 18 }) }
    if (r.kind === 'dizzy') { a.eyes = t < 90 ? 'dizzy' : 'open'; a.mouth = t < 90 ? 'wobble' : 'smile'; a.want.lean = wave(t, 30) * 7 * (1 - ease(t, 80, 100)); a.want.stride = 0.5; a.want.step = t * 0.25; a.hand('both', 27, -20 + wave(t, 30) * 6); if (t < 92) a.front.push(() => { const [hx, hy] = a.head; for (let i = 0; i < 4; i++) { const o = t / 7 + (i * Math.PI) / 2; at(hx + Math.cos(o) * 22 * k, hy - (4 + Math.sin(o) * 4) * k - (a.look.hat === undefined ? 0 : 12 * k), k, () => { box(-2.5, -0.5, 5, 1.5, C.gold); box(-0.75, -2.5, 1.5, 5, C.gold) }) } }) }
    if (r.kind === 'faint') { const isDown = t < 104; a.want.sit = isDown ? 1 : 0; a.want.tall = isDown ? 0.55 : 1; a.want.wide = isDown ? 1.3 : 1; a.eyes = isDown ? 'dizzy' : 'open'; a.mouth = isDown ? 'tongue' : 'pout'; if (isDown) a.hand('both', 32, -5); if (!isDown) { a.want.brow = 0.8; a.hop(106, 116, 9) } if (t < 90) a.front.push(() => { const y = a.head[1] - 10 - t * 0.35; at(a.x + wave(t, 40) * 4, y, k, () => { box(-5, -4, 10, 8, C.white); [-4, -1, 2].forEach(x => box(x, 4, 2, 2, C.white)); box(-3, -2, 2, 2, C.ink); box(1, -2, 2, 2, C.ink); box(-4, -8, 8, 1.5, C.gold) }) }) }
    if (r.kind === 'boop') { if (t < 26) { a.hatUp = -9 * k * arc(t, 0, 52); a.want.tall = t < 6 ? 0.82 : 1; a.want.lid = 0; a.mouth = 'oh' } else { a.want.brow = 0.7; a.mouth = 'pout'; a.want.blush = 0.8 } if (t > 12) a.hand('both', 17, -40) }
    if (r.kind === 'dusts') { a.want.lean = wave(t, 10) * 2; a.hand('both', 21, -20 + wave(t, 8) * 5); a.eyes = t > 24 ? 'happy' : 'open'; a.mouth = t > 24 ? 'smile' : 'flat'; if (t % 8 === 3 && t < 30) this.emit('dust', a.x + (t % 16 === 3 ? 22 : -22) * k, GROUND - 16 * k, C.page, { vy: 0.3, life: 14 }) }
    if (r.kind === 'wake') { a.want.big = t < 14 ? 2.5 : 0; a.hop(1, 11, 10); a.mouth = t < 14 ? 'oh' : 'smile'; if (t > 14) a.hand('r', 13, -31); if (t === 2) this.emit('bang', a.x, top - 6, C.gold, { life: 18 }) }
    if (r.kind === 'back') { if (t < 24) a.hop(4, 20, 16); a.eyes = t > 20 ? 'happy' : 'open'; a.mouth = 'grin'; a.want.blush = 0.8; if (t > 18) { a.hand('r', 28 + wave(t, 11) * 5, -45); a.want.lean = -2 } }
    if (r.kind === 'missed') { a.want.blush = 1; if (t < 60) { a.eyes = 'teary'; a.want.big = 2; a.mouth = 'grin'; a.want.up = Math.abs(wave(t, 14)) * 9; a.hand('both', 26, -46) } else { a.eyes = 'hearts'; a.mouth = 'grin'; a.hand('both', 27, -30 + wave(t, 12) * 6); a.want.lean = wave(t, 24) * 4 } if (t % 16 === 8) this.emit('heart', a.x + random(-24, 24), top, t % 32 === 8 ? C.red : C.pink, { vy: -0.7, life: 34 }) }
    if (r.kind === 'praise') { a.eyes = t < 50 ? 'hearts' : 'happy'; a.mouth = 'grin'; a.want.blush = 1; a.want.lean = wave(t, 26) * 5; a.hand('both', t < 50 ? 14 : 8, t < 50 ? -26 : -21); a.want.up = Math.abs(wave(t, 13)) * 3; if (t % 14 === 5) this.emit(t % 28 === 5 ? 'heart' : 'small', a.x + random(-28, 28), top + 4, pick([C.red, C.pink, C.rose]), { vy: -0.8, life: 36 }) }
    if (r.kind === 'oops') { a.want.big = t < 24 ? 2 : 0; a.mouth = t < 24 ? 'oh' : 'wobble'; a.want.brow = -0.9; a.want.lean = t < 8 ? 5 : -1; if (t > 20) a.hand('r', 13, -39 + wave(t, 12)); if (t === 3) { this.emit('drop', a.x + 23, GROUND - 42, C.sky, { vx: 0.5, vy: -0.6, g: 0.08, life: 24 }); this.emit('bang', a.x, top - 4, C.red, { life: 22 }) } }
    if (r.kind === 'passed') { a.eyes = 'happy'; a.mouth = 'grin'; a.want.brow = 0; a.hop(4, 18, 13); a.hand('r', 22, t < 40 ? -50 : -24); a.want.blush = 0.8; if (t === 10) for (let i = 0; i < 5; i++) this.emit('star', a.x + (i - 2) * 14, top + Math.abs(i - 2) * 5, i % 2 ? C.green : C.gold, { vx: (i - 2) * 0.4, vy: -0.8, life: 24 }) }
    if (r.kind === 'rocket') {
      // Off it goes: something was pushed.
      const up = t < 36 ? 0 : ((t - 36) ** 2) * 0.05
      a.want.turn = 5; a.want.lookX = 3; a.want.lookY = clamp(-up / 10, -3.5, 2); a.mouth = t < 36 ? 'flat' : 'grin'; if (t < 36) { a.hand('r', 27, -14); a.want.lean = 3 } else { a.hand('r', 24, -44 + wave(t, 10) * 4); a.want.blush = 0.8; a.eyes = t > 70 ? 'stars' : 'open' }
      a.front.push(() => at(a.x + 44, GROUND - up + (t < 36 && t > 20 ? wave(t, 3) : 0), 1, () => { box(-5, -20, 10, 15, C.white); box(-3, -24, 6, 4, C.red); box(-1, -26, 2, 2, C.red); box(3, -20, 2, 15, C.line); box(-2, -17, 4, 4, C.blue); box(-8, -10, 3, 7, C.red); box(5, -10, 3, 7, C.wine); if (t > 22) { const f = 3 + (t % 3) * 2; box(-3, -5, 6, f, C.gold); box(-1.5, -5, 3, f + 2, C.red) } else box(-3, -5, 6, 3, C.slate) }))
      if (t > 22 && t < 70 && t % 3 === 0) this.emit('puff', a.x + 44 + random(-6, 6), GROUND - Math.max(3, up - 2), C.page, { vx: random(-0.9, 0.9), vy: 0.1, life: 18 })
    }
    if (t > (REACTS[r.kind] ?? 40)) m.react = undefined
  }
  private petted(a: Actor): void {
    const t = a.since
    a.eyes = 'happy'; a.mouth = t % 60 < 30 ? 'cat' : 'smile'; a.want.blush = 1; a.want.tall = 0.93 + wave(t, 5) * 0.012; a.want.wide = 1.04
    a.want.lean = clamp((this.pointer.x - a.x) / 4 / a.k, -7, 7); a.want.lookX = a.want.lean * 0.3; a.hand('both', 23, -14); a.want.sit = 0.3
    // Leg goes thump, thump, thump.
    if (t > 50) { a.want.stride = 0.6; a.want.step = Math.floor(t / 3) % 2 ? 1.5 : 0 }
    if (t % 18 === 6) this.emit(hash(t) > 0.4 ? 'heart' : 'small', a.x + random(-20, 20) * a.k, a.head[1] - 6, pick([C.red, C.pink, C.rose]), { vy: -0.75, life: 34 })
  }

  // ---- What he does otherwise ----

  private sleep(a: Actor): void {
    const t = a.since
    const p = ease(t, 0, 40)
    a.look = { ...a.look, hat: t > 40 ? 'nightcap' : (a.look.hat ?? 'nightcap') }
    a.want.sit = p; a.want.lid = 1 - p; a.want.tall = 1 - p * 0.14 + wave(t, 130) * 0.035 * p; a.want.wide = 1 + p * 0.05 - wave(t, 130) * 0.015 * p; a.want.lean = p * 2; a.hand('both', 24, -8)
    a.go(a.home, 1)
    if (p < 1) return
    const up = ease(t, 40, 60)
    a.front.push(() => at(a.x, GROUND + (1 - up) * 20, 1, () => { box(-27, -13, 54, 13, C.navy); box(-27, -13, 54, 3, C.sky); for (let i = 0; i < 6; i++) box(-24 + i * 9, i % 2 ? -8 : -5, 3, 3, C.gold) }))
    if (t % 130 > 40 && t % 130 < 118) { const g = ease(t % 130, 40, 100); a.front.push(() => { const [x, y] = a.spot(8, -17); at(x, y, 1, () => { const r = 1.5 + g * 3; box(-r, -r * 0.7, r * 2, r * 1.4, C.sky); box(-r * 0.7, -r, r * 1.4, r * 2, C.sky); box(-r * 0.5, -r * 0.6, 1.5, 1.5, C.white) }) }) }
    if (t % 65 === 20) this.emit(t % 130 === 20 ? 'Z' : 'z', a.x + 24, GROUND - 38, C.blue, { vx: 0.25, vy: -0.4, life: 70 })
  }
  private idles(a: Actor): void {
    const { mood } = this
    if (this.idle === undefined) {
      a.go(a.home, 1.2)
      // At rest he breathes, and has a look around.
      a.want.tall = 1 + wave(this.t, 96) * 0.018
      if (this.pointer.isIn && this.pointer.still < 90) { a.want.lookX = clamp((this.pointer.x - a.x) / 9, -4.5, 4.5); a.want.lookY = clamp((this.pointer.y - GROUND + 30) / 9, -3.5, 3); a.want.turn = a.want.lookX * 0.7 } else { const n = Math.floor(this.t / 70); if (hash(n) > 0.6) a.want.lookX = (hash(n + 7) - 0.5) * 7 }
      if (mood < -0.4) { a.want.brow = -0.7; a.want.tall -= 0.04; a.want.lookY += 1 } else if (mood > 0.5) { a.mouth = 'smile'; a.want.blush = 0.4 }
      if (this.hour >= 23 || this.hour < 6) a.want.lid = 0.6
      this.nextIdle -= 1
      if (this.nextIdle > 0) return
      const can = Object.entries(IDLES).filter(([name, { when }]) => !this.last.includes(name) && (when === undefined || when(mood, this.hour, a))).map(([name]) => name)
      this.idle = mood < -0.4 && can.includes('sulk') ? 'sulk' : pick(can); this.last = [...this.last, this.idle].slice(-9); a.since = 0
    }
    const now = IDLES[this.idle ?? '']
    if (now === undefined || a.since > now.long) { this.idle = undefined; this.nextIdle = random(110, 420); return }
    now.act(a, this)
  }

  private mini(a: Actor, m: Mind, i: number): boolean {
    const t = a.t - m.partAt
    const seat = Math.round((-24 - a.home) / MINI_WIDE)
    const { minis, outfit } = this.closet
    a.look = minis === 'none' ? {} : minis === 'match' ? lookFrom(outfit ?? seasonal(new Date())) : { hat: MINI_HATS[Math.abs(m.id) % MINI_HATS.length] ?? 'beanie' }
    if (m.part === 'comes') { a.ready('comes'); a.want.up = t < 14 ? -40 + ease(t, 0, 10) * 52 : arc(t, 0, 28) * 12; if (t > 14) { a.eyes = 'happy'; a.mouth = 'grin'; a.hand('r', 28, -44 + wave(t, 10) * 4) } if (t > 46) { m.part = 'works'; m.partAt = a.t } return true }
    const desk = (state: 'on' | 'bad' | 'off', down = 0): void => { if (Math.abs(a.x - a.home) < 16) a.front.push(() => at(a.home + 17, GROUND + down, 0.92, () => laptop(a.t + seat * 23, m.id, state))) }
    if (m.part === 'works') {
      a.ready('works')
      a.go(a.home - 6, 1.4)
      const n = (a.t + i * 37) % 260
      a.want.turn = 5; a.want.lookX = 2; a.want.lookY = 1; a.want.tall -= Math.abs(wave(a.t, 9)) * 0.03; a.want.lean = 2
      a.hand('r', 27, -12 - Math.max(0, wave(a.t, 8)) * 7); a.hand('l', 11, -12 - Math.max(0, wave(a.t, 8, 0.5)) * 7)
      if (n > 200 && n < 232) { a.hand('r', 9, -20); a.want.lookY = -3; a.want.turn = 0 } else if (n > 232) { a.eyes = 'happy'; a.mouth = 'smile'; a.want.up = Math.abs(wave(n, 14)) * 5 }
      desk('on', (1 - ease(t, 0, 10)) * 26)
      return true
    }
    a.ready(m.part)
    const out = m.part === 'done' ? 66 : 92
    if (m.part === 'done') { a.eyes = 'happy'; a.mouth = 'grin'; a.want.blush = 1; a.hop(4, 16, 16); a.hop(20, 32, 12); a.hand('both', 25, -46); if (t === 8 || t === 24) for (let j = 0; j < 4; j++) this.emit('spark', a.x + (j - 1.5) * 12, GROUND - 34, j % 2 ? C.gold : C.pink, { vx: (j - 1.5) * 0.5, vy: -0.9, life: 20 }); if (t < 40) desk('on', ease(t, 28, 40) * 26) } else {
      const isBad = m.part === 'bad'
      a.want.brow = -1; a.mouth = 'wobble'; if (isBad) { a.eyes = t > 24 ? 'teary' : 'open'; a.want.big = t < 24 ? 2.5 : 1; a.hand('both', 26, t > 30 && t < 70 ? -32 : -18) } else a.want.lookY = 2
      if (isBad && t < 50 && t % 7 === 2) this.emit('puff', a.home + 24, GROUND - 22, t % 2 ? C.gray : C.slate, { vx: random(-0.3, 0.3), vy: -0.8, life: 24 })
      desk(isBad ? 'bad' : 'off', ease(t, 66, 80) * 26)
    }
    if (t > out) a.want.up = -ease(t, out, out + 10) * 66

    return t < out + 14
  }

  /** Whether anything out of the ordinary goes on with someone, and that comes first. */
  private isTaken(a: Actor, m: Mind): boolean {
    if (m.pets > 0) m.pets = Math.max(0, m.pets - 1.1)
    if (m.carried !== undefined) { a.ready('carried'); this.carried(a, m); return true }
    if (m.falling !== undefined) { a.ready('falls'); this.falls(a, m); return true }
    if (m.chase !== undefined) {
      a.ready('chase')
      if (a.look.hat === undefined) { m.chase = undefined; a.hat.mode = 'on'; return false }
      this.chase(a, m)
      return true
    }
    if (m.react !== undefined) { a.ready(`react-${m.react.kind}`); this.reacts(a, m); return true }
    if (m.pets > 42 || (a.doing === 'petted' && m.pets > 8)) { a.ready('petted'); this.petted(a); return true }

    return false
  }

  tick(): void {
    this.t += 1
    this.pointer.still += 1
    this.him.mark(); for (const { a: one } of this.minis) one.mark()
    if (this.t % 900 === 0) this.hour = new Date().getHours()
    const { him: a, mind: m, doing } = this
    a.look = lookFrom(this.closet.outfit ?? seasonal(new Date()))
    if (a.hat.mode !== 'on' && m.chase === undefined && a.look.hat !== undefined) { m.chase = { step: a.hat.mode === 'down' ? 'fetch' : 'catch', t: 0, tries: 0, rounds: 0, v: 0 }; this.idle = undefined }

    // What he should be doing, once he has been at the last thing for long enough.
    const wants: string = this.party !== undefined ? 'done' : doing.act
    const isWork = SCENES[this.scene] !== undefined && this.scene !== 'ponder' && this.scene !== 'think'
    if (wants !== this.scene && (this.t - this.sceneAt > LEAST || !isWork || wants === 'done' || wants === 'pause')) {
      this.scene = wants; this.sceneAt = this.t; this.idle = undefined; this.nextIdle = random(60, 200)
      if (wants === 'done') this.isBig = this.party?.kind === 'big'
    }
    const isTaken = this.isTaken(a, m)
    const isBrief = m.react !== undefined && PASSING.test(m.react.kind)
    const scene = SCENES[this.scene]
    // What he works with goes down before anything else comes up.
    const needs = isTaken && !isBrief ? '' : (scene?.set ?? '')
    if (this.set !== needs) { this.level -= 0.14; if (this.level <= 0) { this.level = 0; this.set = needs } } else this.level = Math.min(1, this.level + 0.1)
    if (this.set === '') this.level = needs === '' ? 1 : this.level
    if (this.knock !== 0) this.knock = Math.abs(this.knock) < 0.4 ? 0 : this.knock * -0.72

    if (!isTaken) {
      if (scene !== undefined) {
        const isDrawn = this.set === scene.set
        a.home = scene.home
        a.ready(isDrawn ? this.scene : 'goes')
        const isThere = Math.abs(a.x - scene.home) < 30 || a.go(scene.home, 3)
        if (isDrawn && isThere) { if (!/^(search|web|stuck)$/.test(this.scene)) a.go(scene.home, 2.6); scene.act(a, this) } else a.go(scene.home, 3)
        if (this.party !== undefined && this.scene === 'done') { this.party.t += 1; if (this.party.t > (this.isBig ? 96 : 60)) this.party = undefined }
      } else {
        this.quiet += 1
        a.home = 64
        if (this.isAsleep) { a.ready('sleep'); this.sleep(a) } else { a.ready('idle' + (this.idle ?? '')); this.idles(a) }
      }
    } else this.party = undefined
    this.hats(a); a.settle()

    this.minis = this.minis.filter((one, i) => {
      const { a: mini, m: mind } = one
      const isThere = mind.part === 'works' && this.isTaken(mini, mind) ? true : this.mini(mini, mind, i)
      this.hats(mini); mini.settle()

      return isThere
    })
    for (const b of this.bits) { b.age += 1; b.x += b.vx; b.y += b.vy; b.vy += b.g; if (b.kind === 'confetti') { b.vx *= 0.97; b.vy = Math.min(b.vy, 1.2) } }
    this.bits = this.bits.filter(({ age, life }) => age < life)
  }

  /** The whole picture, `p` of the way from the last step to this one. */
  draw(p = 1): Layer[] {
    begin(this.left, this.sky, this.right)
    const { shell } = this.doing
    // What still runs in the background only shows where nothing else stands.
    if (shell !== 'none' && this.mind.carried === undefined && this.mind.falling === undefined && this.set === '' && this.scene !== 'search') at(114, GROUND, 0.9, () => layer('washer', () => washer(shell, this.t)))
    for (const { a } of this.minis) a.between(p, () => a.draw())
    this.him.between(p, () => this.him.draw())
    layer('bits', () => drawBits(this.bits, p))

    return pen.layers.filter(({ parts }) => parts.length > 0).map(one => ({ ...one, x: one.x + this.base }))
  }
  /** One picture that stands for what goes on, for anyone who wants less motion. */
  still(): Layer[] { for (let i = 0; i < 50; i++) this.tick(); this.bits = []; return this.draw() }
}
export { steady }
