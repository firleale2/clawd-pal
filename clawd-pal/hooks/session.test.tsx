import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Doing } from '../types'

type Piece = { kind: string; [key: string]: unknown }
const settle = async (): Promise<void> => { for (let i = 0; i < 300; i++) await Promise.resolve() }
/** A session under the mod, with what he was told all along. */
const session = ($: Engine, on: On) => {
  const seen: Doing[] = []
  let pieces: readonly Piece[] = []
  let result: () => Promise<object> = async () => ({ result: {} })
  let agents: { id: string; status: string }[] = []
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.after', () => new Promise(() => undefined) as never)
  on('state.get', { key: 'doing' }, () => ({ value: { value: seen.at(-1), version: seen.length } }) as never)
  on('state.set', { key: 'doing' }, (_, e) => { seen.push(e.value as Doing); return { value: { isSet: true, version: seen.length } } as never })
  on('store.get', () => ({ value: undefined }) as never)
  on('command.register', () => ({ value: { command: 'clawd' } }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: {}, rateLimits: [{ percentUsed: 100 }] } }) as never)
  on('agent.list', () => ({ value: agents }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('classic.StopFailure', () => ({}))
  on('tool.call', () => result() as never)
  on('turn.step', async function* (_, e) { for (const piece of pieces) yield piece as never; return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: null, usage: null } as const })

  return {
    seen, last: () => seen.at(-1), acts: () => seen.map(({ act }) => act),
    start: async (agentId?: string) => { await $.turn.start({ turnId: agentId ?? 't', ...(agentId !== undefined && { agentId }) } as never); await settle() },
    step: async (...given: Piece[]) => { pieces = given; for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'm', messages: [] } as never)); await settle() },
    tool: async (tool: string, command: string, answer: () => Promise<object>) => { let finish = (): void => undefined; const wait = new Promise<void>(go => (finish = go)); result = async () => { await wait; return answer() }; const done = $.tool.call({ tool, command, tool_use_id: `u${seen.length}` } as never); await settle(); const during = seen.at(-1)?.act; finish(); await done; await settle(); return during },
    end: async (more: object = {}, agentId?: string) => { await $.turn.complete({ reason: 'answer', answer: 'Done.', durationMs: 5, isAborted: false, turnId: agentId ?? 't', ...(agentId !== undefined && { agentId }), ...more } as never); await settle() },
    say: async (text: string) => { await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } } as never); await settle() },
    lists: (now: typeof agents) => void (agents = now),
  }
}

test('he thinks, works, replies and celebrates', async ($, on) => {
  const s = session($, on)
  await s.start(); expect(s.last()?.act).toBe('ponder')
  await s.step({ kind: 'thinking', index: 0, text: '' }, { kind: 'tool', index: 1, id: 'a', name: 'Edit' }); expect(s.acts()).toContain('code')
  expect(await s.tool('Bash', 'npm test', async () => ({ result: {} }))).toBe('command')
  expect(s.last()?.news.at(-1)?.kind).toBe('passed')
  await s.step({ kind: 'thinking', index: 0, text: '' }); expect(s.last()?.act).toBe('think')
  await s.step({ kind: 'text', index: 0, text: 'Hi' }); expect(s.acts()).toContain('reply')
  await s.end(); expect(s.last()?.act).toBe('idle'); expect(s.last()?.news.at(-1)?.kind).toBe('done')
  await s.start(); await s.end({ durationMs: 200_000 }); expect(s.last()?.news.at(-1)?.kind).toBe('big')
})
test('a question leaves him waiting with his sign, until you answer', async ($, on) => {
  const s = session($, on)
  await s.start(); await s.end({ answer: 'Want me to push it?' }); expect(s.last()?.act).toBe('asks')
  await s.start(); expect(s.last()?.act).toBe('ponder')
})
test('he winces at a failed command, and glows at a kind word', async ($, on) => {
  const s = session($, on)
  await s.start(); await s.tool('Bash', 'npm test', async () => ({ result: {}, isError: true }))
  expect(s.last()?.news.at(-1)?.kind).toBe('oops'); expect(s.last()?.mood).toBeLessThan(0)
  await s.say('bro this is a masterpiece'); expect(s.last()?.news.at(-1)?.kind).toBe('praise'); expect(s.last()?.mood).toBeGreaterThan(0)
})
test('subagents come as minis, and leave the way they ended', async ($, on) => {
  const s = session($, on)
  await s.start(); s.lists([{ id: 'x', status: 'running' }, { id: 'y', status: 'running' }])
  await s.start('x'); await s.start('y'); expect(s.last()?.helpers).toEqual([0, 1])
  s.lists([{ id: 'x', status: 'completed' }, { id: 'y', status: 'running' }]); await s.end({}, 'x'); expect(s.last()?.helpers).toEqual([1]); expect(s.last()?.cut).toEqual([])
  await s.end(); expect(s.last()?.act).toBe('team')
  s.lists([]); await s.end({ reason: 'error' }, 'y'); expect(s.last()?.helpers).toEqual([]); expect(s.last()?.cut).toEqual([{ id: 1, how: 'bad' }]); expect(s.last()?.act).toBe('idle')
})
test('interrupted he stops, and out of usage he puts his feet up', async ($, on) => {
  const s = session($, on)
  await s.start(); await s.end({ reason: 'aborted', isAborted: true }); expect(s.last()?.act).toBe('pause')
  await s.start(); await $.classic.StopFailure({ error: 'rate_limit' } as never); await s.end({ reason: 'error' }); expect(s.last()?.act).toBe('spent')
  await s.start(); expect(s.last()?.act).toBe('ponder')
})
test('what a tool answers, and what is said, goes through unchanged', async ($, on) => {
  const s = session($, on)
  await s.start()
  await s.tool('Bash', 'ls', async () => ({ result: { stdout: 'x' } }))
  const heard = await $.tool.call({ tool: 'Bash', command: 'ls', tool_use_id: 'q' } as never)
  expect((heard as { result?: unknown }).result).toEqual({ stdout: 'x' })
  expect(await $.prompt.submit({ text: 'thanks', wait: false, origin: { kind: 'composer' } } as never)).toEqual({ text: 'thanks' })
})
