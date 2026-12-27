/** What he is acting out. */
export type Act = 'idle' | 'ponder' | 'think' | 'command' | 'code' | 'read' | 'search' | 'web' | 'reply' | 'team' | 'compact' | 'stuck' | 'spent' | 'asks' | 'pause'
/** Something that happened once: he reacts to each of these a single time. */
export type News = { id: number; kind: 'done' | 'big' | 'oops' | 'praise' | 'rocket' | 'passed' }
/** What is going on in the session, as far as he needs to know. `helpers` has a number for each subagent at work, the oldest first. */
export type Doing = {
  act: Act
  helpers: readonly number[]
  /** The latest that didn't finish: something went wrong, or they were stopped. */
  cut: readonly { id: number; how: 'bad' | 'off' }[]
  shell: 'none' | 'running' | 'completed' | 'failed'
  news: readonly News[]
  /** How he feels about it all, from -1 to 1. */
  mood: number
}
export type Outfit = { hat?: string; face?: string; neck?: string }
/** What was picked in the wardrobe. Without an `outfit` he dresses for the time of year. */
/** `spot` is where along the message box he was put down: 0 at its right end, 1 at its left. */
export type Closet = { outfit: Outfit | null; minis: 'mixed' | 'match' | 'none'; size: number; favourites: readonly Outfit[]; spot: number }
export type Tab = 'sets' | 'hat' | 'face' | 'neck'

declare module 'claude-code' {
  interface PluginState {
    'clawd-pal': { doing: Doing; closet: Closet; tab: Tab; stage: { take: number; isOff: boolean } }
  }
}
