// Following the session is adapted from busy-clawd, Copyright (c) 2026 samyin999, MIT License.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Act, Doing, News } from '../types'
import { actForTool, cheerFor, FOLLOWED, isKind, isQuestion } from './acts'
import { clamp, GROUND, WIDE } from './art'
import { PER_COLUMN, PER_ROW } from './size'
import { closetNow, fetchCloset, hangWardrobe, openWardrobe, settleAt } from './wardrobe'

const START: Doing = { act: 'idle', helpers: [], cut: [], shell: 'none', news: [], mood: 0 }
const state = atom({ plugin: 'clawd-pal', key: 'doing' } as const, START)
const stage = atom({ plugin: 'clawd-pal', key: 'stage' } as const, { take: 0, isOff: false })
type Timer = ReturnType<EngineInterface['clock']['after']>

/** What the main conversation is doing, and what is left of it for later. */
let main: Act = 'idle'
let isInTurn = false
/** Whether he has begun to work in this response. Until then he thinks on his feet. */
let isAtWork = false
const thinking = (): Act => (isAtWork ? 'think' : 'ponder')
const running = new Map<string, Act>()
let streaming: Act | undefined
const whatIsLeft = (): Act => {
  const tools = [...running.values()]

  return tools.findLast(act => act !== 'team') ?? streaming ?? tools.at(-1) ?? (isInTurn ? thinking() : working.size > 0 ? 'team' : 'idle')
}
/** The subagents at work, the number each was given, and how the last of them ended that didn't finish. */
const working = new Set<string>()
const numbers = new Map<string, number>()
const cut = new Map<number, 'bad' | 'off'>()
let born = 0
const heard = new Map<string, number>()
const HOW_CUT: Readonly<Record<string, 'bad' | 'off'>> = { error: 'bad', refusal: 'bad', failed: 'bad', aborted: 'off', killed: 'off' }
/** Commands left running in the background. */
const shells = new Set<string>()
let shell: Doing['shell'] = 'none'
let news: readonly News[] = []
let mood = 0
const feel = (by: number): void => { mood = clamp(mood + by, -1, 1) }
/** A request that failed is often put right by the next try, so he only minds a second one in a row, or a long wait. */
let failing: Timer | undefined
let isStuck = false
let isSpent = false
let failure: string | undefined
const compactions = new Set<object>()
const ENDED = /<task-id>([\w-]+)<\/task-id>(?:\s*<([\w-]+)>[^<]*<\/\2>)*?\s*<status>(\w+)<\/status>/g
/** From here on, a response was a long one, in milliseconds. */
const LONG = 90_000

const actNow = (): Act => {
  if (compactions.size > 0) return 'compact'
  if (isSpent && working.size === 0) return 'spent'
  if (isStuck) return 'stuck'

  return main === 'team' && working.size === 0 ? 'reply' : main
}
const now = (): Doing => ({ act: actNow(), helpers: [...working].map(id => numbers.get(id) ?? 0), cut: [...cut].slice(-12).map(([id, how]) => ({ id, how })), shell, news, mood: Math.round(mood * 10) / 10 })
/** Tells him what is going on. Never waited on, so it can't hold anything up. */
let told = ''
function tell($: EngineInterface): void {
  if (!/^(idle|ponder|asks|pause|spent|compact)$/.test(actNow())) isAtWork = true
  const all = JSON.stringify(now())
  if (all === told) return
  told = all
  void update($, state, () => now()).catch(() => { told = '' })
}
function show($: EngineInterface, act: Act): void { main = act; tell($) }
function happened($: EngineInterface, kind: News['kind']): void {
  news = [...news, { id: (news.at(-1)?.id ?? 0) + 1, kind }].slice(-6)
  tell($)
}

const join = (id: string): void => {
  const number = numbers.get(id) ?? born++
  numbers.set(id, number); working.add(id); cut.delete(number)
  isAtWork = true
  if (!isInTurn || (running.size > 0 && whatIsLeft() === 'team')) main = 'team'
}
const leave = (id: string, how?: 'bad' | 'off'): void => {
  if (!working.delete(id)) return
  if (how !== undefined) { cut.set(numbers.get(id) ?? 0, how); if (how === 'bad') feel(-0.15) }
  if (working.size === 0 && main === 'team') main = isInTurn ? thinking() : 'idle'
}
/** Checks against the session's own list, for one that ended without a word or was already running. */
async function recount($: EngineInterface): Promise<void> {
  const before = new Map(heard)
  for (const { id, status } of await $.agent.list()) {
    if (heard.get(id) !== before.get(id)) continue
    if (status === 'running' || status === 'waiting') { if (!heard.has(id)) join(id) } else if (status !== 'pending') leave(id, HOW_CUT[status])
  }
  tell($)
}
const stopWaiting = (): void => { failing?.cancel(); failing = undefined }
function getThrough($: EngineInterface): void {
  stopWaiting()
  if (!isStuck && !isSpent) return
  isStuck = isSpent = false
  tell($)
}
async function checkUsage($: EngineInterface): Promise<void> {
  const { rateLimits } = await $.session.usage()
  const at = await $.clock.now()
  if (isInTurn || !rateLimits.some(({ percentUsed, resetsAt }) => percentUsed >= 99 && !(resetsAt !== undefined && Date.parse(resetsAt) <= at))) return
  isSpent = true
  tell($)
}
function end($: EngineInterface, id: string, how: Doing['shell']): void {
  if (!shells.delete(id) || shells.size > 0) return
  shell = how
  tell($)
  // It stays for a while, so that there is time to see how it went.
  $.clock.after(5 * 60_000, () => { if (shell === how) { shell = 'none'; tell($) } })
}
function leaveRunning($: EngineInterface, ids: readonly string[]): void {
  ids.forEach(id => shells.add(id))
  if (shells.size > 0) shell = 'running'
  tell($)
}
function startOver($: EngineInterface): void {
  running.clear(); working.clear(); heard.clear(); cut.clear(); compactions.clear(); stopWaiting()
  streaming = failure = undefined
  isInTurn = isAtWork = isStuck = false
  main = 'idle'; told = ''
  void recount($).catch(() => tell($))
}

/** The app takes his drawing away when it is too slow to answer. He steps out then, and comes back a little later. */
const COMES_BACK = [1500, 4000, 10_000, 30_000, 60_000] as const
let falls = 0
let fellAt = 0
let isAway = false
async function comeBack($: EngineInterface): Promise<void> {
  isAway = false
  if ((await read($, stage)).isOff) await update($, stage, ({ take }) => ({ take: take + 1, isOff: false }))
}
async function stepOut($: EngineInterface): Promise<void> {
  isAway = true
  const at = await $.clock.now()
  falls = at - fellAt > 3 * 60_000 ? 1 : falls + 1
  fellAt = at
  if (falls <= 12) $.clock.after(COMES_BACK[Math.min(falls - 1, 4)] ?? 60_000, () => void comeBack($).catch(() => undefined))
  await update($, stage, ({ take }) => ({ take, isOff: true }))
}
const nameOf = (take: number): string => `clawd-${take}`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'clawd', description: 'Open Clawd’s wardrobe: outfits, hats and size' }).catch(() => undefined)
    const last = await read($, state)
    news = last.news; mood = last.mood
    born = Math.max(born, ...last.helpers.map(id => id + 1), ...last.cut.map(({ id }) => id + 1))
    await fetchCloset($).catch(() => undefined)
    await recount($).catch(() => undefined)
    await comeBack($).catch(() => undefined)
    tell($)

    return next(e)
  })
  on('command.run', { command: 'clawd' }, async $ => {
    await openWardrobe($)

    return { text: 'Clawd’s wardrobe is open.' }
  })
  on('session.load', async ($, e, next) => {
    const done = await next(e)
    if (done.skip === undefined) startOver($)

    return done
  })

  // Only two things are looked at here: whether you said something nice, and how a background command ended.
  on('prompt.submit', ($, e, next) => {
    if (e.origin.kind === 'task-notification') for (const [, id = '', , status = ''] of e.text.matchAll(ENDED)) end($, id, status === 'completed' ? 'completed' : 'failed')
    if (/^(composer|bridge|sdk)$/.test(e.origin.kind) && e.isMeta !== true && isKind(e.text)) { feel(0.5); happened($, 'praise') }

    return next(e)
  })

  on('session.append', { door: 'notice', message: { name: 'api_error' } }, ($, e, next) => {
    if (e.agentId === undefined && isInTurn && !isStuck) {
      const isSecond = failing !== undefined
      stopWaiting()
      if (isSecond) { isStuck = true; tell($) } else failing = $.clock.after(8000, () => { isStuck = true; tell($) })
    }

    return next(e)
  })
  on('session.compact', { trigger: ['manual', 'auto', 'plugin'] }, async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const mine = {}
    compactions.add(mine)
    tell($)
    try { return await next(e) } finally { compactions.delete(mine); tell($) }
  })
  on('classic.StopFailure', ($, e, next) => {
    if (e.agent_id === undefined) failure = e.error

    return next(e)
  })
  on('classic.Stop', ($, e, next) => {
    if (e.background_tasks !== undefined) {
      const still = e.background_tasks.filter(({ type, status }) => type === 'shell' && (status === 'running' || status === 'pending')).map(({ id }) => id)
      const gone = [...shells].filter(id => !still.includes(id))
      if (gone.length > 0) $.clock.after(10_000, () => gone.forEach(id => end($, id, 'completed')))
      leaveRunning($, still)
    }

    return next(e)
  })

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      running.clear(); compactions.clear(); stopWaiting()
      streaming = failure = undefined
      isInTurn = true; isStuck = isSpent = false; isAtWork = working.size > 0
      mood *= 0.8; told = ''
      main = thinking()
      if (falls > 12) void comeBack($).catch(() => undefined)
      // He may have been dressed in another session.
      void fetchCloset($).catch(() => undefined)
    } else { heard.set(e.agentId, (heard.get(e.agentId) ?? 0) + 1); join(e.agentId) }
    tell($)

    return next(e)
  })
  // Looks at the kind of each piece as it streams, and passes every one on as it is.
  on('turn.step', async function* ($, e, next) {
    const isHis = e.agentId === undefined
    if (isHis) { isInTurn = true; running.clear(); streaming = undefined; show($, whatIsLeft()) }
    try {
      for await (const piece of next(e)) {
        if (isHis && isInTurn) {
          if (piece.kind !== 'engine') getThrough($)
          const act = piece.kind === 'thinking' ? thinking() : piece.kind === 'text' ? 'reply' : piece.kind === 'tool' ? actForTool(piece.name) : undefined
          if (act !== undefined) {
            streaming = act === 'team' ? 'reply' : act
            show($, streaming)
            if (piece.kind === 'tool' && !FOLLOWED.test(piece.name)) running.set(piece.id, act)
          }
        }
        yield piece
      }
    } finally {
      if (isHis) { streaming = undefined; stopWaiting(); if (running.size > 0) show($, whatIsLeft()) }
    }
  })
  on('tool.call', { tool: FOLLOWED }, async ($, e, next) => {
    const act = e.agentId === undefined ? actForTool(e.tool) : undefined
    if (act === undefined) return next(e)
    running.set(e.tool_use_id, act)
    show($, act === 'team' ? whatIsLeft() : act)
    try {
      const done = await next(e)
      const { backgroundTaskId, task_id } = Object(done.result) as { [key: string]: unknown }
      const { command } = e as { command?: unknown }
      if (typeof backgroundTaskId === 'string') leaveRunning($, [backgroundTaskId])
      else if (act === 'command' && isInTurn) {
        const cheer = typeof command === 'string' ? cheerFor(command) : undefined
        if (done.isError === true) { feel(-0.2); happened($, 'oops') } else if (done.deny === undefined && cheer !== undefined) { feel(0.2); happened($, cheer) }
      }
      if (e.tool === 'TaskStop' && typeof task_id === 'string') end($, task_id, 'failed')

      return done
    } finally {
      if (running.delete(e.tool_use_id)) show($, whatIsLeft())
    }
  })
  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) {
      running.clear(); compactions.clear(); stopWaiting()
      streaming = undefined; isInTurn = isStuck = false; told = ''
      const isDone = e.reason === 'answer'
      feel(isDone ? 0.15 : e.reason === 'error' ? -0.4 : 0)
      show($, working.size > 0 ? 'team' : !isDone ? 'pause' : isQuestion(e.answer) ? 'asks' : 'idle')
      if (isDone && working.size === 0) happened($, e.durationMs > LONG ? 'big' : 'done')
      // Interrupted, he waits a while for what comes next, and then goes back to minding his own business.
      if (!isDone) $.clock.after(30_000, () => { if (main === 'pause' && !isInTurn) show($, 'idle') })
      if (failure === 'rate_limit' || failure === 'billing_error') void checkUsage($).catch(() => undefined)
      void recount($).catch(() => undefined)
    } else { heard.set(e.agentId, (heard.get(e.agentId) ?? 0) + 1); leave(e.agentId, HOW_CUT[e.reason]); tell($) }

    return next(e)
  })

  hangWardrobe(on)
  on('ui.message', ($, e, next) => {
    if (JSON.stringify(e.data) === '{"wardrobe":true}') void openWardrobe($).catch(() => undefined)
    const { spot } = Object(e.data) as { spot?: unknown }
    if (typeof spot === 'number') void settleAt($, spot).catch(() => undefined)

    return next(e)
  })
  on('ui.fault', async ($, e, next) => {
    const { take, isOff } = await read($, stage)
    if (!isAway && !isOff && e.element === nameOf(take)) await stepOut($)

    return next(e)
  })
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    // A terminal draws whole cells only, too coarse for him.
    if (e.surface !== 'desktop') return next(e)
    const { take, isOff } = await read($, stage)
    if (isOff) return next(e)
    const { Box, Client } = $.ui.resolve(e)
    const wears = await closetNow($)
    const doing = await read($, state)
    const [across, down] = [wears.size / PER_COLUMN, wears.size / PER_ROW]
    // All of the chat is his to be carried around in, as columns from his usual corner, three from the right end of the message box.
    const { floatColumns, maxColumns } = e.props
    const toRight = maxColumns + 3
    const reach = { left: WIDE - (floatColumns - toRight) / across, right: WIDE + toRight / across, boxLeft: WIDE - (floatColumns - toRight - maxColumns) / across, boxRight: WIDE + 3 / across, words: 29 / across }
    // He can be lifted as high as the app lets anything float: what is empty there lets clicks through.
    const sky = Math.max(0, Math.floor(e.props.floatRows / down) - GROUND)
    const rows = (GROUND + sky) * down

    return (
      <Box width={0} height={0}>
        <Box position="absolute" anchor="above" right={-maxColumns} bottom={0} width={floatColumns} height={rows}>
          <Client key={nameOf(take)} module="./stage.tsx" width={floatColumns} height={rows} props={{ doing, closet: wears, reach, sky }} />
        </Box>
      </Box>
    )
  })
}
