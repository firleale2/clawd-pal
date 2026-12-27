import type { ClientModule } from 'claude-code'

import type { Closet, Doing } from '../types'
import { GROUND } from './art'
import type { Layer } from './art'
import { Stage } from './brain'
import type { Reach } from './brain'
import { PER_COLUMN, PER_ROW } from './size'

/** He thinks thirty times a second, whatever happens, and is drawn up to sixty times, in between as well. */
const STEP_MS = 1000 / 30
const FRAME_MS = 16
/** How far he may fall behind before he skips ahead instead of catching up, in steps. */
const MOST_BEHIND = 6

type Props = { doing: Doing; closet: Closet; reach: Reach; sky: number }
/** `left` is the edge the drawing was made for. */
type Drawn = { layers: Layer[]; left: number }
/** What each drawing's own Clawd is up to, kept beside it, as a surface's state is only for what is drawn. */
const stages = new WeakMap<object, Stage>()
const fits = new WeakMap<object, string>()

const Clawd: ClientModule<Props, Drawn> = ({ doing, closet, reach, sky }, surface) => {
  const { Box } = surface.elements
  let stage = stages.get(surface)
  if (stage === undefined) {
    const mine = new Stage()
    stage = mine
    stages.set(surface, mine)
    let key = ''
    mine.onSpot = spot => surface.post({ spot })
    let wasFocused = true
    let before = performance.now()
    let owed = 0
    let drawnAt = 0
    /** About how long it is between two of his turns: on a computer that is busy he asks for fewer pictures. */
    let pace = FRAME_MS
    surface.every(FRAME_MS, () => {
      const now = performance.now()
      const passed = now - before
      before = now
      pace += (Math.min(passed, 200) - pace) * 0.08
      if (surface.isWindowFocused !== wasFocused) { wasFocused = surface.isWindowFocused; mine.focus(wasFocused, Date.now()) }
      if (surface.isMotionReduced) return
      owed += passed / STEP_MS
      // Late or not, a second of his takes a second.
      if (owed > MOST_BEHIND) owed = 1
      while (owed >= 1) { mine.tick(); owed -= 1 }
      const every = !wasFocused || pace > 45 ? 60 : pace > 26 ? 30 : 0
      if (now - drawnAt < every) return
      const layers = mine.draw(owed)
      const next = JSON.stringify(layers)
      if (next === key) return
      key = next
      drawnAt = now
      surface.setState({ layers, left: mine.left + mine.base })
    })
    surface.onPointer(e => {
      const scale = mine.scale
      mine.touch({ type: e.type, x: ((e.fine?.x ?? e.x + 0.5) * PER_COLUMN) / scale + mine.left, y: ((e.fine?.y ?? e.y + 0.5) * PER_ROW) / scale - mine.sky, ...(e.button !== undefined && { button: e.button }) })
    })
    mine.onWardrobe = () => surface.post({ wardrobe: true })
  }
  stage.sky = sky
  const fit = JSON.stringify(reach)
  if (fits.get(surface) !== fit) { fits.set(surface, fit); stage.fits(reach) }
  const isNews = stage.isNewsTo(doing, closet, 0)
  if (isNews) stage.hear(doing, closet, 0)
  // A change of width moves his own left edge, so what was drawn for the old one is of no use.
  const layers = surface.isMotionReduced ? (isNews || surface.state?.left !== reach.left ? stage.still() : surface.state.layers) : surface.state?.left === reach.left ? surface.state.layers : stage.draw()
  const { scale } = stage
  const [across, down] = [scale / PER_COLUMN, scale / PER_ROW]

  return (
    <Box width={(reach.right - reach.left) * across} height={(GROUND + sky) * down}>
      {layers.map(({ key, x, y, parts }) => (
        <Box key={key} position="absolute" left={(x - reach.left) * across} top={(y + sky) * down} width={0} height={0}>
          {parts.map(([px, py, wide, tall, color]) => (
            <Box position="absolute" left={px * across} top={py * down} width={wide * across} height={tall * down} backgroundColor={color} />
          ))}
        </Box>
      ))}
    </Box>
  )
}

export default Clawd
