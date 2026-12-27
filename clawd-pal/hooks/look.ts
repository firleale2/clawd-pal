import { at, box, C, sprite, stamp, wave } from './art'

/**
 * Everything there is to wear. A hat is drawn around the middle of its brim, which rests on his head. What goes on his face
 * is drawn around the middle between his eyes, and what goes around his neck around the middle of his front.
 */
export type Wear = { name: string; draw: (t: number, sway: number) => void; behind?: (t: number, sway: number) => void; tall?: number }

const band = (w: number, y: number, h: number, color: string): void => box(-w / 2, y, w, h, color)
const flower = sprite('.ii.', 'iyyi', 'iyyi', '.ii.')
const skull = sprite('.www.', 'wkwkw', 'wwwww', '.w.w.')
const star = sprite('..y..', '.yyy.', 'yyyyy', '.y.y.')

/** `sway` is how far whatever dangles has swung out. */
export const HATS: Readonly<Record<string, Wear>> = {
  beanie: { name: 'Beanie', tall: 17, draw: (_, sway) => {
    band(30, -12, 2, C.navy); band(34, -10, 6, C.blue); box(-14, -11, 8, 2, C.sky)
    ;[-12, -4, 4, 12].forEach(x => box(x - 1, -9, 2, 5, C.navy))
    band(38, -4, 5, C.sky); band(38, 0, 1, C.navy)
    box(-4 + sway, -17, 8, 6, C.white); box(-3 + sway, -18, 6, 1, C.white); box(-3 + sway, -12, 6, 1, C.line)
  } },
  santa: { name: 'Santa hat', tall: 19, draw: (_, sway) => {
    band(34, -7, 5, C.red); box(-15, -11, 27, 4, C.red); box(-10, -15, 20, 4, C.red); box(-4, -18, 15, 3, C.red)
    box(-14, -10, 6, 2, '#f07a7a'); box(9, -17, 7, 4, C.red); box(13, -14 + Math.abs(sway) / 2, 6, 7, C.red); box(-15, -5, 31, 2, C.wine)
    band(40, -4, 6, C.white); band(40, 1, 1, C.line)
    box(13 + sway, -8 + Math.abs(sway) / 2, 7, 7, C.white); box(14 + sway, -2 + Math.abs(sway) / 2, 5, 1, C.line)
  } },
  party: { name: 'Party hat', tall: 22, draw: (t) => {
    for (let i = 0; i < 6; i++) box(-11 + i * 2, -3 - i * 3, 22 - i * 4, 3, i % 2 === 0 ? C.violet : C.gold)
    box(-10, -3, 3, 3, C.plum); box(-6, -9, 2, 3, C.plum)
    const by = Math.round(wave(t, 24))
    box(-3 + by, -23, 6, 4, C.pink); box(-1 + by, -25, 2, 7, C.rose); band(24, 0, 1, C.plum)
  } },
  crown: { name: 'Crown', tall: 14, draw: (t) => {
    band(32, -7, 8, C.gold)
    ;[-15, -6, 3, 12].forEach((x, i) => { box(x, -11, 4, 4, C.gold); box(x + 1, -13, 2, 2, C.gold); box(x + 1, -14, 2, 2, i % 2 ? C.blue : C.red) })
    band(32, -1, 2, C.amber); box(-15, -7, 30, 1, '#ffe9a3')
    box(-2, -6, 4, 4, C.red); box(-11, -5, 3, 3, C.green); box(8, -5, 3, 3, C.blue)
    const g = Math.floor(t / 5) % 24; if (g < 8) box(-15 + g * 4, -7, 2, 7, '#fff3c9')
  } },
  wizard: { name: 'Wizard hat', tall: 25, draw: (t, sway) => {
    band(26, -6, 6, C.plum); box(-11, -11, 21, 5, C.plum); box(-8 + sway * 0.3, -16, 15, 5, C.plum); box(-4 + sway * 0.6, -20, 10, 4, C.plum); box(1 + sway, -24, 8, 4, C.plum); box(6 + sway, -22, 5, 3, C.plum)
    box(-11, -6, 3, 5, C.violet); box(-9, -11, 3, 5, C.violet); band(26, -3, 3, C.gold); band(44, 0, 3, C.plum); box(-22, 0, 44, 1, C.violet)
    if (Math.floor(t / 12) % 3 !== 0) stamp(star, 2, -12); box(-6, -9, 2, 2, C.gold)
  } },
  witch: { name: 'Witch hat', tall: 24, draw: (_, sway) => {
    band(25, -7, 7, C.night); box(-9, -12, 19, 5, C.night); box(-6 + sway * 0.4, -17, 14, 5, C.night); box(-1 + sway, -21, 9, 4, C.night); box(5 + sway, -23, 6, 3, C.night)
    box(-10, -7, 2, 4, C.slate); band(25, -4, 4, '#e8833a'); box(-3, -5, 6, 6, C.gold); box(-1, -3, 2, 2, C.night); band(44, 0, 3, C.night); band(44, 0, 1, C.slate)
  } },
  tophat: { name: 'Top hat', tall: 19, draw: () => {
    band(26, -18, 18, C.night); box(-11, -17, 3, 13, C.slate); band(26, -6, 4, C.red); box(-11, -6, 3, 4, '#f07a7a'); band(40, -1, 3, C.night); band(40, -1, 1, C.slate)
  } },
  cowboy: { name: 'Cowboy hat', tall: 15, draw: () => {
    band(24, -12, 12, C.brown); box(-10, -14, 8, 3, C.brown); box(2, -14, 8, 3, C.brown); box(-10, -12, 3, 7, C.tan); band(24, -4, 3, C.bark); box(-2, -5, 4, 4, C.gold)
    band(42, -1, 3, C.brown); box(-24, -4, 5, 4, C.brown); box(19, -4, 5, 4, C.brown); band(40, 1, 1, C.bark); box(-23, -4, 3, 1, C.tan)
  } },
  chef: { name: 'Chef hat', tall: 19, draw: (_, sway) => {
    box(-16 + sway * 0.5, -17, 32, 9, C.white); box(-12 + sway * 0.5, -19, 10, 3, C.white); box(1 + sway * 0.5, -20, 11, 4, C.white); band(26, -9, 10, C.paper)
    ;[-9, -2, 5].forEach(x => box(x, -8, 1, 7, C.page)); box(-16 + sway * 0.5, -9, 32, 1, C.page); band(28, -1, 2, C.page)
  } },
  propeller: { name: 'Propeller cap', tall: 17, draw: t => {
    box(-16, -8, 11, 8, C.red); box(-5, -8, 10, 8, C.gold); box(5, -8, 11, 8, C.blue); box(-12, -11, 24, 3, C.gold); box(-12, -11, 7, 3, C.red); box(5, -11, 7, 3, C.blue)
    box(-1, -15, 2, 4, C.slate); box(12, -1, 11, 2, C.navy)
    const w = [20, 12, 4, 12][Math.floor(t / 2) % 4] ?? 4
    box(-w / 2, -17, w / 2, 2, C.red); box(0, -17, w / 2, 2, C.blue); band(34, 0, 1, C.slate)
  } },
  grad: { name: 'Graduation cap', tall: 11, draw: (_, sway) => {
    band(28, -5, 6, C.night); band(44, -9, 3, C.slate); band(36, -11, 2, C.slate); band(36, -6, 1, C.night); box(-1, -11, 2, 1, C.gold)
    box(0, -10, 18, 1, C.gold); box(17 + sway * 0.4, -10, 1, 9, C.gold); box(16 + sway * 0.7, -2, 3, 4, C.gold)
  } },
  pirate: { name: 'Pirate hat', tall: 15, draw: () => {
    band(40, -6, 6, C.night); band(32, -10, 4, C.night); band(20, -14, 4, C.night); box(-22, -4, 3, 5, C.night); box(19, -4, 3, 5, C.night)
    band(38, 0, 1, C.gold); box(-20, -7, 4, 1, C.gold); box(16, -7, 4, 1, C.gold); box(-10, -15, 20, 1, C.gold); stamp(skull, 0, -9)
  } },
  hardhat: { name: 'Hard hat', tall: 12, draw: () => {
    band(32, -7, 7, C.gold); band(24, -11, 4, C.gold); box(-3, -13, 6, 12, '#ffe08a'); box(-14, -7, 3, 5, '#ffe9a3'); band(40, -1, 3, C.amber); band(40, -1, 1, C.gold)
  } },
  cat: { name: 'Cat ears', tall: 11, draw: (t) => {
    const flick = Math.floor(t / 4) % 40 === 0 ? 1 : 0
    ;[-16, 6].forEach((x, i) => { const y = i ? flick : 0; box(x, -3 + y, 10, 5, C.night); box(x + 1, -7 + y, 8, 4, C.night); box(x + 3, -10 + y, 4, 3, C.night); box(x + 3, -5 + y, 4, 5, C.pink) }); band(34, 0, 2, C.night)
  } },
  bunny: { name: 'Bunny ears', tall: 23, draw: (_, sway) => {
    ;[-12, 4].forEach((x, i) => { const s = sway * (i ? 1 : 0.6); box(x, -11, 8, 12, C.white); box(x + s * 0.5, -19, 8, 8, C.white); box(x + 1 + s, -22, 6, 4, C.white); box(x + 2 + s * 0.5, -18, 4, 16, C.pink) }); band(34, 0, 2, C.page)
  } },
  frog: { name: 'Frog hat', tall: 14, draw: t => {
    const shut = Math.floor(t / 3) % 47 === 0
    band(38, -5, 7, C.green); band(32, -8, 3, C.green)
    ;[-15, 5].forEach(x => { box(x, -13, 10, 9, C.green); box(x + 2, -11, 6, 6, C.white); if (!shut) box(x + 4, -10, 3, 4, C.ink); else box(x + 2, -11, 6, 6, C.pine) })
    box(-8, -3, 16, 1, C.pine); box(-10, -4, 2, 1, C.pine); box(8, -4, 2, 1, C.pine); band(38, 1, 1, C.pine)
  } },
  sprout: { name: 'Sprout', tall: 13, draw: (_, sway) => {
    box(-1, -5, 2, 6, C.pine); box(-1 + sway * 0.4, -9, 2, 4, C.pine)
    box(-9 + sway, -12, 8, 3, C.green); box(-7 + sway, -13, 5, 1, C.mint); box(-6 + sway, -9, 5, 1, C.green); box(1 + sway, -11, 8, 3, C.green); box(2 + sway, -12, 5, 1, C.mint); box(1 + sway, -8, 5, 1, C.pine)
  } },
  flowers: { name: 'Flower crown', tall: 6, draw: () => {
    band(38, -1, 3, C.pine); [-16, 2].forEach(x => { stamp(flower, x + 2, -4); stamp(flower, x + 11, -3, false) }); [-8, 9].forEach(x => { box(x, -3, 3, 3, C.white); box(x + 1, -2, 1, 1, C.gold) })
  } },
  headphones: { name: 'Headphones', tall: 5, draw: () => {
    band(38, -4, 3, C.slate); band(30, -5, 1, C.gray); box(-22, -2, 3, 6, C.slate); box(19, -2, 3, 6, C.slate); box(-24, 4, 6, 9, C.cyan); box(18, 4, 6, 9, C.cyan); box(-20, 5, 2, 7, C.slate); box(18, 5, 2, 7, C.slate); box(-24, 5, 1, 7, C.white)
  } },
  detective: { name: 'Detective hat', tall: 12, draw: () => {
    band(30, -9, 9, C.tan); band(22, -12, 3, C.tan); box(-4, -13, 8, 2, C.brown)
    for (let i = 0; i < 5; i++) { box(-14 + i * 6, -9, 1, 8, C.brown); if (i < 3) box(-15, -8 + i * 3, 30, 1, C.brown) }
    box(-23, -2, 12, 3, C.brown); box(11, -2, 12, 3, C.brown); band(30, 0, 2, C.bark)
  } },
  nightcap: { name: 'Nightcap', tall: 16, draw: (_, sway) => {
    band(34, -7, 6, C.violet); box(-14, -11, 27, 4, C.violet); box(-8, -14, 22, 3, C.violet); box(8, -13, 10, 5, C.violet); box(14, -9 + Math.abs(sway) / 2, 7, 9, C.violet)
    ;[[-10, -6], [-2, -10], [5, -6], [11, -11]].forEach(([x = 0, y = 0]) => box(x, y, 2, 2, C.gold)); band(38, -2, 4, C.sky)
    box(14 + sway, -1 + Math.abs(sway) / 2, 7, 6, C.white)
  } },
}

/** Whatever goes on his face is told where his eyes are, and stays on them as he looks around. */
export type FaceWear = { name: string; draw: (t: number, sway: number, left: number, right: number) => void }
export const FACES: Readonly<Record<string, FaceWear>> = {
  glasses: { name: 'Round glasses', draw: (_, _s, l, r) => { [l, r].forEach(x => { box(x - 3, -5, 6, 1, C.night); box(x - 3, 4, 6, 1, C.night); box(x - 4, -4, 1, 8, C.night); box(x + 3, -4, 1, 8, C.night) }); box(l + 4, -1, r - l - 8, 1, C.night) } },
  shades: { name: 'Sunglasses', draw: (t, _s, l, r) => { box(l - 4, -4, r - l + 8, 2, C.ink); const g = Math.floor(t / 3) % 50; [l, r].forEach(x => { box(x - 4, -4, 8, 7, C.ink); box(x - 3, 3, 6, 1, C.ink); box(x - 3 + (g < 5 ? g : 0), -3, 2, g < 5 ? 5 : 2, C.slate) }) } },
  hearts: { name: 'Heart glasses', draw: (_, _s, l, r) => { box(l + 4, -2, r - l - 8, 1, C.wine); [l, r].forEach(x => { box(x - 4, -4, 3, 3, C.red); box(x + 1, -4, 3, 3, C.red); box(x - 4, -3, 8, 4, C.red); box(x - 3, 1, 6, 1, C.red); box(x - 2, 2, 4, 1, C.red); box(x - 1, 3, 2, 1, C.red); box(x - 3, -3, 2, 1, C.pink) }) } },
  monocle: { name: 'Monocle', draw: (_, _s, _l, r) => { box(r - 3, -5, 6, 1, C.gold); box(r - 3, 4, 6, 1, C.gold); box(r - 4, -4, 1, 8, C.gold); box(r + 3, -4, 1, 8, C.gold); box(r + 2, 5, 1, 7, C.amber) } },
  moustache: { name: 'Moustache', draw: (_, _s, l, r) => { const m = (l + r) / 2; box(m - 8, 5, 7, 3, C.bark); box(m + 1, 5, 7, 3, C.bark); box(m - 10, 4, 3, 2, C.bark); box(m + 7, 4, 3, 2, C.bark); box(m - 2, 4, 4, 2, C.bark) } },
}

export const NECKS: Readonly<Record<string, Wear>> = {
  scarf: { name: 'Scarf', draw: (t, sway) => { band(42, -3, 6, C.red); band(42, 2, 1, C.wine); [-17, -7, 3, 13].forEach(x => box(x, -3, 3, 6, C.paper)); const f = sway + wave(t, 40); box(9, 3, 7, 4, C.red); box(9 + f * 0.5, 7, 7, 3, C.paper); box(9 + f, 10, 7, 4, C.red); box(9 + f, 14, 1, 1, C.red); box(12 + f, 14, 1, 1, C.red); box(15 + f, 14, 1, 1, C.red) } },
  bowtie: { name: 'Bow tie', draw: () => { box(-8, -3, 6, 7, C.red); box(2, -3, 6, 7, C.red); box(-7, -2, 2, 2, '#f07a7a'); box(-2, -2, 4, 5, C.wine); box(-8, 0, 1, 1, C.clay); box(7, 0, 1, 1, C.clay) } },
  tie: { name: 'Tie', draw: (_, sway) => { band(12, -4, 2, C.white); box(-2, -3, 4, 3, C.navy); box(-3 + sway * 0.3, 0, 6, 9, C.blue); box(-3 + sway * 0.3, 3, 6, 2, C.navy); box(-2 + sway * 0.4, 9, 4, 2, C.blue) } },
  bell: { name: 'Bell collar', draw: (_, sway) => { band(41, -3, 3, C.red); band(41, -1, 1, C.wine); const x = sway * 0.6; box(-3 + x, 0, 6, 5, C.gold); box(-2 + x, -1, 4, 7, C.gold); box(-2 + x, 1, 1, 2, '#fff0b8'); box(-1 + x, 3, 2, 2, C.ink) } },
  cape: { name: 'Cape', behind: (t, sway) => { const f = sway * 1.4 + wave(t, 50) * 1.5; box(-23, -4, 46, 9, C.red); box(-24 - f * 0.4, 5, 47, 7, C.red); box(-26 - f, 12, 50, 6, C.red); box(-26 - f, 17, 50, 1, C.wine); box(-24, -4, 2, 14, C.wine) }, draw: () => { band(41, -4, 3, C.red); band(41, -2, 1, C.wine); box(-3, -5, 6, 5, C.gold); box(-2, -4, 2, 2, '#fff0b8') } },
  lei: { name: 'Flower garland', draw: () => { [-18, -11, -4, 3, 10, 17].forEach((x, i) => { const y = 2 - Math.abs(i - 2.5) * 1.6; at(x + 1, y, 1, () => { box(-3, -2, 5, 5, [C.pink, C.gold, C.white][i % 3] ?? C.pink); box(-1, 0, 2, 2, [C.red, C.white, C.gold][i % 3] ?? C.red) }) }) } },
}

export type Look = { hat?: string; face?: string; neck?: string }
export const SLOTS = { hat: HATS, face: FACES, neck: NECKS } as const
export type Slot = keyof typeof SLOTS
export const SETS: readonly (readonly [string, Look])[] = [
  ['Wizard', { hat: 'wizard', face: 'glasses', neck: 'cape' }], ['Detective', { hat: 'detective', face: 'monocle', neck: 'scarf' }], ['Pirate', { hat: 'pirate', face: 'moustache' }],
  ['Royal', { hat: 'crown', neck: 'cape' }], ['Too cool', { hat: 'headphones', face: 'shades' }], ['Winter', { hat: 'beanie', neck: 'scarf' }],
  ['Gentleman', { hat: 'tophat', face: 'monocle', neck: 'bowtie' }], ['Kitty', { hat: 'cat', neck: 'bell' }], ['Holiday', { hat: 'flowers', face: 'hearts', neck: 'lei' }],
  ['Head chef', { hat: 'chef', face: 'moustache', neck: 'bowtie' }], ['Office', { hat: 'grad', face: 'glasses', neck: 'tie' }], ['Party', { hat: 'party', face: 'hearts', neck: 'bowtie' }],
]
/** What suits the time of year, until something else is picked. */
export const seasonal = (now: Date): Look => {
  const [month, day] = [now.getMonth() + 1, now.getDate()]
  if ((month === 12 && day === 31) || (month === 1 && day <= 2)) return { hat: 'party', neck: 'bowtie' }
  if (month === 12) return { hat: 'santa', neck: 'scarf' }
  if (month === 10 && day > 14) return { hat: 'witch' }
  if (month <= 2 || month === 11) return { hat: 'beanie', neck: 'scarf' }

  return month <= 5 ? { hat: 'sprout' } : month <= 8 ? { hat: 'propeller' } : { hat: 'detective' }
}
export const MINI_HATS = ['beanie', 'frog', 'party', 'bunny', 'propeller', 'hardhat', 'cat', 'sprout'] as const
/** Only what is still there: another version may have saved something that isn't. */
export const lookFrom = (saved: unknown): Look => {
  const from = Object(saved) as Record<string, unknown>
  const look: Look = {}
  for (const slot of ['hat', 'face', 'neck'] as const) {
    const id = from[slot]
    if (typeof id === 'string' && Object.hasOwn(SLOTS[slot], id)) look[slot] = id
  }

  return look
}
