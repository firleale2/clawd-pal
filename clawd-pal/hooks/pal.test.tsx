import { expect, test } from 'claude-code/testing'

import type { Closet, Doing } from '../types'
import { actForTool, cheerFor, isKind, isQuestion } from './acts'
import { GROUND } from './art'
import { Stage } from './brain'

const SPOT = { plugin: 'clawd-pal', component: 'BesidePrompt', requestId: 'beside', surface: 'desktop', props: { maxColumns: 8, floatRows: 40, floatColumns: 130, isWorking: false, view: {} } } as const
const PANE = { plugin: 'clawd-pal', component: 'Pane', requestId: 'clawd-wardrobe', surface: 'desktop', props: { title: 'Wardrobe', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as const
const IDLE: Doing = { act: 'idle', helpers: [], cut: [], shell: 'none', news: [], mood: 0 }
const CLOSET: Closet = { outfit: { hat: 'crown' }, minis: 'mixed', size: 1, favourites: [], spot: 0 }
const ACTS = ['idle', 'ponder', 'think', 'command', 'code', 'read', 'search', 'web', 'reply', 'team', 'compact', 'stuck', 'spent', 'asks', 'pause'] as const

for (const act of ACTS)
  test(`he stands on the message box and acts out ${act}, within what the app takes`, async ($, on) => {
    const doing: Doing = { ...IDLE, act, helpers: [0, 1, 2, 3, 4], cut: [], shell: 'running' }
    on('state.get', { key: 'doing' }, () => ({ value: { value: doing, version: 1 } }) as never)
    const ui = await $.ui.mount(SPOT)
    let most = 0
    for (let i = 0; i < 7; i++) { await ui.advance(396); most = Math.max(most, JSON.stringify(await ui.drawn({ in: 'clawd-0' })).length) }
    expect(most).toBeGreaterThan(5000)
    expect(most).toBeLessThan(95_000)
    await ui.unmount()
  })

test('a right-click on him opens the wardrobe, and what is picked there is kept', async ($, on) => {
  const opened: string[] = []
  const kept: unknown[] = []
  on('ui.open', (_, e) => { opened.push(e.id); return { value: { isPlaced: true } } as never })
  on('store.set', (_, e) => { kept.push(e.value); return { value: undefined } as never })
  const ui = await $.ui.mount(SPOT)
  await ui.post({ wardrobe: true })
  expect(opened).toEqual(['clawd-wardrobe'])
  await ui.unmount()
  const pane = await $.ui.mount(PANE)
  for (const tab of ['hat', 'face', 'neck', 'sets']) { await pane.press({ key: `tab-${tab}` }); expect(await pane.find({ type: 'Svg' })).toBeDefined() }
  await pane.press({ key: 'set-Wizard' })
  await pane.press({ key: 'keep' })
  await pane.press({ key: 'size-Big' })
  expect(kept.at(-1)).toEqual({ outfit: { hat: 'wizard', face: 'glasses', neck: 'cape' }, minis: 'mixed', size: 1.5, favourites: [{ hat: 'wizard', face: 'glasses', neck: 'cape' }], spot: 0 })
  await pane.unmount()
})

const begin = (doing: Partial<Doing> = {}): Stage => { const s = new Stage(); s.hear({ ...IDLE, ...doing }, CLOSET, 0); for (let i = 0; i < 130; i++) s.tick(); return s }
test('he always gets his hat back', () => {
  for (let round = 0; round < 25; round++) {
    const s = begin()
    const [x, y] = s.him.head
    s.touch({ type: 'down', x, y: y - 5, button: 'left' })
    for (let i = 0; i < 12; i++) { s.touch({ type: 'move', x: x + i * 2, y: y - 5 - i * 3 }); s.tick() }
    expect(s.him.isHatOn).toBe(false)
    // Even from as high as it can be held, he gets there in the end.
    let i = 0
    while (!s.him.isHatOn && i++ < 3000) s.tick()
    expect(s.him.isHatOn).toBe(true)
  }
})
test('a hat that is let go of, wherever that is, ends up on his head', () => {
  for (let to = 0; to <= 128; to += 8) {
    const s = begin({ act: 'command' })
    const [x, y] = s.him.head
    s.touch({ type: 'down', x, y: y - 5, button: 'left' })
    for (let i = 0; i < 30; i++) { s.touch({ type: 'move', x: to, y: 30 + (to % 60) }); s.tick() }
    s.touch({ type: 'up', x: to, y: 30 })
    for (let i = 0; i < 400; i++) s.tick()
    expect(s.him.isHatOn).toBe(true)
  }
})
test('carried and dropped, he lands on his feet, on the stage', () => {
  const s = begin()
  s.touch({ type: 'down', x: s.him.x, y: GROUND - 16, button: 'left' })
  for (let i = 0; i < 40; i++) { s.touch({ type: 'move', x: i * 9 - 60, y: 30 }); s.tick() }
  expect(s.him.pose.up).toBeGreaterThan(20)
  s.touch({ type: 'up', x: 300, y: 30 })
  for (let i = 0; i < 200; i++) s.tick()
  expect(Math.abs(s.him.pose.up)).toBeLessThan(12)
  expect(s.him.x).toBeGreaterThan(20)
  expect(s.him.x).toBeLessThan(108)
})
test('he can be lifted to the top of the chat, and floats back down', () => {
  const s = begin(); s.sky = 500
  s.touch({ type: 'down', x: s.him.x, y: GROUND - 16, button: 'left' })
  for (let i = 0; i < 60; i++) { s.touch({ type: 'move', x: s.him.x, y: GROUND - 16 - i * 12 }); s.tick() }
  expect(s.him.pose.up).toBeGreaterThan(480)
  s.touch({ type: 'up', x: s.him.x, y: -480 })
  for (let i = 0; i < 60; i++) s.tick()
  expect(s.him.pose.up).toBeGreaterThan(200)
  for (let i = 0; i < 260; i++) s.tick()
  expect(Math.abs(s.him.pose.up)).toBeLessThan(12)
})
const CHAT = { left: -900, right: 220, boxLeft: -800, boxRight: 146, words: 200 }
test('he lives wherever in the chat he is put down, and only ever on the message box', () => {
  for (const [to, up] of [[-300, 30], [-300, 300], [-890, 200], [210, 200], [-700, 5], [100, 60]] as const) {
    const s = new Stage(); const kept: number[] = []
    s.onSpot = spot => kept.push(spot); s.fits(CHAT); s.sky = 400; s.hear({ ...IDLE, act: 'team', helpers: [0, 1, 2] }, CLOSET, 0)
    for (let i = 0; i < 130; i++) s.tick()
    const at = (): number => s.him.x + s.base
    s.touch({ type: 'down', x: s.him.x, y: GROUND - 16, button: 'left' })
    const from = s.him.x
    for (let i = 1; i <= 40; i++) { s.touch({ type: 'move', x: from + ((to - from) * i) / 40, y: GROUND - 16 - (up * i) / 40 }); s.tick() }
    for (let i = 0; i < 10; i++) s.tick()
    expect(Math.abs(at() - Math.max(-862, Math.min(182, to)))).toBeLessThan(3)
    s.touch({ type: 'up', x: to, y: GROUND - 16 - up })
    let before = at()
    for (let i = 0; i < 300; i++) { s.tick(); expect(Math.abs(at() - before)).toBeLessThan(60); before = at() }
    expect(kept).toHaveLength(1)
    const wanted = Math.max(-788 + 64, Math.min(64, to))
    expect(Math.abs(s.base + 64 - wanted)).toBeLessThan(45)
    expect(at()).toBeGreaterThan(-800); expect(at()).toBeLessThan(146)
    expect(s.minis).toHaveLength(3)
    for (const { a } of s.minis) { expect(a.x + s.base).toBeGreaterThan(-800); expect(a.x + s.base).toBeLessThan(146); expect(Math.abs(a.x - a.home)).toBeLessThan(16) }
    // The same place again, in another session, and a new width of the chat keeps him on the box.
    const other = new Stage(); other.fits(CHAT); other.hear(IDLE, { ...CLOSET, spot: kept[0] ?? 0 }, 0)
    expect(other.base).toBe(s.base)
    other.fits({ ...CHAT, left: -400, boxLeft: -300 }); expect(other.base).toBeGreaterThan(-300)
  }
})
test('he knows his tools, and a kind word when he hears one', () => {
  expect(['Bash', 'Edit', 'Read', 'Grep', 'WebSearch', 'Task', 'mcp__x__list_things', 'mcp__x__search'].map(actForTool)).toEqual(['command', 'code', 'read', 'search', 'web', 'team', 'read', 'search'])
  expect([cheerFor('git push -u origin x'), cheerFor('npm test'), cheerFor('git status')]).toEqual(['rocket', 'passed', undefined])
  expect([isKind('bro this is a masterpiece'), isKind('this is not amazing'), isKind('fix the test')]).toEqual([true, false, false])
  expect([isQuestion('Want me to push?'), isQuestion('Shall I? 🧡'), isQuestion('Why? Because.')]).toEqual([true, true, false])
})
