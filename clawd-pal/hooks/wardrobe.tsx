import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'

import type { Closet, Outfit, Tab } from '../types'
import { begin, clamp, flat, GROUND, pen } from './art'
import type { Part } from './art'
import { lookFrom, MINI_HATS, seasonal, SETS, SLOTS } from './look'
import type { Slot } from './look'
import { drawPerson, REST } from './rig'

/** His wardrobe, a pane beside the chat. What is picked there is worn in all sessions, and kept. */
const NEW_CLOSET: Closet = { outfit: null, minis: 'mixed', size: 1, favourites: [], spot: 0 }
const closet = atom({ plugin: 'clawd-pal', key: 'closet' } as const, NEW_CLOSET)
const tabs = atom({ plugin: 'clawd-pal', key: 'tab' } as const, 'sets' as Tab)
const PANE = 'clawd-wardrobe'
const KEPT = 'closet'

/** Whatever was saved, as far as it still makes sense. */
export const closetFrom = (saved: unknown): Closet => {
  const { outfit, minis, size, favourites, spot } = Object(saved) as { [key: string]: unknown }

  return {
    outfit: outfit === null || typeof outfit !== 'object' ? null : lookFrom(outfit),
    minis: minis === 'match' || minis === 'none' ? minis : 'mixed',
    size: typeof size === 'number' && Number.isFinite(size) ? clamp(size, 0.75, 2) : 1,
    favourites: Array.isArray(favourites) ? favourites.slice(0, 12).map(lookFrom) : [],
    spot: typeof spot === 'number' && Number.isFinite(spot) ? clamp(spot, 0, 1) : 0,
  }
}
export async function openWardrobe($: EngineInterface): Promise<void> {
  await $.ui.open({ id: PANE, title: 'Clawd’s wardrobe', columns: 60 })
}
/** What he and his minis have on, for a drawing to read. */
export async function closetNow($: EngineInterface): Promise<Closet> { return closetFrom(await read($, closet)) }
/** Another session may have dressed him since. */
export async function fetchCloset($: EngineInterface): Promise<void> {
  const saved = await $.store.get(KEPT)
  if (saved !== undefined) await update($, closet, () => closetFrom(saved))
}
async function change($: EngineInterface, how: (now: Closet) => Closet): Promise<void> {
  let next: Closet | undefined
  await update($, closet, now => (next = how(now)))
  if (next !== undefined) await $.store.set(KEPT, next)
}

/** He was put down somewhere else, and stays there from now on. */
export async function settleAt($: EngineInterface, spot: number): Promise<void> { await change($, now => closetFrom({ ...now, spot })) }

const same = (a: Outfit, b: Outfit): boolean => a.hat === b.hat && a.face === b.face && a.neck === b.neck
const nameOf = (look: Outfit): string => {
  const set = SETS.find(([, one]) => same(one, look))?.[0]

  return set ?? ((['hat', 'face', 'neck'] as const).map(slot => SLOTS[slot][look[slot] ?? '']?.name).filter(name => name !== undefined).slice(0, 2).join(', ') || 'Just Clawd')
}
/** Him in this, as a picture: the rectangles he is always made of, one path for each color in a row. */
const pictures = new Map<string, string>()
const pictureOf = (look: Outfit, minis: readonly Outfit[] = []): string => {
  const key = JSON.stringify([look, minis])
  const before = pictures.get(key)
  if (before !== undefined) return before
  begin(-200)
  const person = { key: 'him', eyes: 'open', mouth: 'smile', t: 60, sway: 0, puff: 0, isHatOn: true, hatUp: 0, hatTilt: 0 } as const
  drawPerson({ ...person, x: 40, k: 1, pose: { ...REST }, look })
  minis.forEach((mini, i) => drawPerson({ ...person, x: -20 - i * 40, k: 0.6, pose: { ...REST }, look: mini }))
  const parts: readonly Part[] = flat(pen.layers)
  const wide = 80 + minis.length * 40
  const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${80 - wide} ${GROUND - 72} ${wide} 72" shape-rendering="crispEdges">${parts.map(([x, y, w, h, color]) => `<path fill="${color}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`).join('')}</svg>`
  if (pictures.size > 150) pictures.clear()
  pictures.set(key, source)

  return source
}

const TABS: readonly (readonly [Tab, string])[] = [['sets', 'Outfits'], ['hat', 'Hats'], ['face', 'Face'], ['neck', 'Neck']]
const SIZES = [['Small', 0.75], ['Normal', 1], ['Big', 1.5], ['Huge', 2]] as const
const MINIS = [['mixed', 'Mixed hats'], ['match', 'Match him'], ['none', 'No hats']] as const
const CLEAR = '#00000000'
const pickOne = <T,>(list: readonly T[]): T | undefined => list[Math.floor(Math.random() * list.length)]
const anything = (): Outfit => lookFrom({ hat: pickOne(Object.keys(SLOTS.hat)), face: Math.random() < 0.5 ? pickOne(Object.keys(SLOTS.face)) : undefined, neck: Math.random() < 0.6 ? pickOne(Object.keys(SLOTS.neck)) : undefined })

export const hangWardrobe = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    if (e.surface === 'terminal') return next(e)
    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const now = await closetNow($)
    const tab = await read($, tabs)
    const look = now.outfit ?? seasonal(new Date())
    const isKept = now.favourites.some(one => same(one, look))
    const wear = (outfit: Outfit | null) => () => change($, before => ({ ...before, outfit }))
    const card = (key: string, name: string, picture: Outfit, isOn: boolean, onPress: () => Promise<void>) => (
      <Button key={key} plain label={isOn ? `${name}, on now` : name} onPress={onPress}>
        <Box width={13} flexDirection="column" alignItems="center" borderStyle="round" borderColor={isOn ? 'claude' : CLEAR} paddingTop={0.5} paddingBottom={0.5}>
          <Svg source={pictureOf(picture)} width={80} height={72} alt="" />
          <Text size="caption" dimColor={!isOn} wrap="truncate-end">{name}</Text>
        </Box>
      </Button>
    )
    const cards = tab === 'sets'
      ? [
          card('season', 'Seasonal', seasonal(new Date()), now.outfit === null, wear(null)),
          ...now.favourites.map((one, i) => card(`kept-${i}`, `★ ${nameOf(one)}`, one, now.outfit !== null && same(one, look), wear(one))),
          ...SETS.map(([name, one]) => card(`set-${name}`, name, one, now.outfit !== null && same(one, look), wear(one))),
          card('bare', 'Just Clawd', {}, now.outfit !== null && same({}, look), wear({})),
        ]
      : Object.entries(SLOTS[tab]).map(([id, { name }]) => {
          const slot: Slot = tab
          const isOn = look[slot] === id

          return card(`${slot}-${id}`, name, { [slot]: id }, isOn, () => change($, before => {
            const { [slot]: _, ...rest } = before.outfit ?? seasonal(new Date())

            return { ...before, outfit: isOn ? rest : { ...rest, [slot]: id } }
          }))
        })
    const minis: readonly Outfit[] = now.minis === 'none' ? [{}, {}, {}] : now.minis === 'match' ? [look, look, look] : [0, 1, 3].map(i => ({ hat: MINI_HATS[i] ?? 'beanie' }))
    const choice = (key: string, name: string, isOn: boolean, onPress: () => Promise<void>) => (
      <Button key={key} plain label={isOn ? `${name}, chosen` : name} onPress={onPress}><Text size="footnote" dimColor={!isOn} weight={isOn ? 'medium' : 'regular'}>{name}</Text></Button>
    )

    return (
      <Box flexDirection="column" alignItems="center" paddingX={1} paddingY={1}>
        <Svg source={pictureOf(look, minis)} width={400} height={144} alt={`Clawd and three minis, he wears: ${nameOf(look)}`} />
        <Box marginTop={0.5} gap={1.5} flexWrap="wrap" justifyContent="center">
          <Button key="surprise" plain dimColor label="Surprise me" onPress={() => change($, before => ({ ...before, outfit: anything() }))} />
          <Button key="keep" plain dimColor label={isKept ? '★ Forget this look' : '☆ Keep this look'} onPress={() => change($, before => ({ ...before, favourites: isKept ? before.favourites.filter(one => !same(one, look)) : [look, ...before.favourites].slice(0, 12) }))} />
        </Box>
        <Box marginTop={0.5} gap={1} justifyContent="center" flexWrap="wrap"><Text size="footnote" dimColor>Size</Text>{SIZES.map(([name, size]) => choice(`size-${name}`, name, now.size === size, () => change($, before => ({ ...before, size }))))}</Box>
        <Box marginTop={0.25} gap={1} justifyContent="center" flexWrap="wrap"><Text size="footnote" dimColor>Minis</Text>{MINIS.map(([id, name]) => choice(`minis-${id}`, name, now.minis === id, () => change($, before => ({ ...before, minis: id }))))}</Box>
        <Box marginTop={1} marginBottom={0.75} gap={0.5} justifyContent="center">
          {TABS.map(([id, name]) => (
            <Button key={`tab-${id}`} plain label={id === tab ? `${name}, showing` : name} onPress={() => update($, tabs, () => id).then(() => undefined)}>
              <Box flexDirection="column" paddingX={1}><Text dimColor={id !== tab} weight="medium">{name}</Text><Box height={0.1} marginTop={0.4} backgroundColor={id === tab ? 'claude' : CLEAR} /></Box>
            </Button>
          ))}
        </Box>
        <Box flexWrap="wrap" gap={0.5} justifyContent="center">{cards}</Box>
      </Box>
    )
  })
}
