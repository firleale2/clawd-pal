// Adapted from busy-clawd, Copyright (c) 2026 samyin999, MIT License.
import type { Act } from '../types'

/** The tools he follows from start to finish: those that can take long or leave something running. All others go by without him. */
export const FOLLOWED = /^(Bash|PowerShell|TaskStop|Agent|Task|Workflow)$/
/** Housekeeping that shows nothing worth acting out. */
const QUIET = /update_plan|mark_?chapter|AskUserQuestion|wrap_?up|^Todo|^Task(Create|Update|List|Get)$|show_pane|get_layout|dismiss_task|^(Yield|Poll|EnterPlanMode|ExitPlanMode)$/i
const BY_KIND: readonly (readonly [RegExp, Act])[] = [
  [/^Web|Claude_Browser|chrome|browser|web_?(search|fetch)/i, 'web'],
  [/^(Agent|Task|Workflow)$/, 'team'],
  [/SendMessage$|start_session|send_message/, 'reply'],
  [/^(Bash|PowerShell|Monitor|KillShell|TaskStop)$|terminal/, 'command'],
  [/^(Edit|MultiEdit|Write|NotebookEdit)$|show_widget|publish_|edit_version|(write|edit|create)_file/, 'code'],
  [/^(Grep|Glob|LSP|ToolSearch)$|(?<![a-z])(search|find|query)|(Search|Find|Query)/, 'search'],
  [/^(Read|Skill)$|(?<![a-z])(read|list|get|fetch|view|status)|(Read|List|Get|Fetch|View|Status)/, 'read'],
  [/(?<![a-z])(reply|comment)/, 'reply'],
]
/** What to act out for a tool, by its name alone; `undefined` to carry on as he was. */
export const actForTool = (tool: string): Act | undefined => (QUIET.test(tool) ? undefined : (BY_KIND.find(([pattern]) => pattern.test(tool))?.[1] ?? 'command'))

/** What a command was for, if it is one he cheers about when it works. */
export const cheerFor = (command: string): 'rocket' | 'passed' | undefined => {
  if (/\bgit\s+(-\S+\s+\S+\s+)*push\b|\bgh\s+release\s+create\b/.test(command)) return 'rocket'

  return /\b(pytest|vitest|jest|playwright test|(npm|pnpm|yarn|bun|cargo|go|dotnet|deno|plugin) (run )?test)\b/.test(command) ? 'passed' : undefined
}
/** Whether a message is a kind word. Only short ones: in a long one it is likely about something else. */
export const isKind = (text: string): boolean =>
  text.length < 160 && !/\b(not|isn'?t|doesn'?t|don'?t|never|no)\b/i.test(text) && /\b(thanks|thank you|thx|tysm|ty|i love (it|this|that|you|him)|love (it|this|you)|good (job|bot|boy|work)|great (job|work)|nice (job|work|one)|well done|amazing|awesome|masterpiece|goated|adorable|so cute|you rock|legend)\b/i.test(text)
/** Whether an answer ends by asking something. */
export const isQuestion = (answer: string): boolean => /\?[\s*_)"'’”`]*(\p{Extended_Pictographic}\uFE0F?\s*)?$/u.test(answer)
