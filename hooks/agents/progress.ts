// What an agent says of itself, and how long it still needs. Pure functions.
import type { Agent, Row, Status, Step } from '../../types'

/** Added to a subagent's task, so that the panel has something to show. */
export const brief = (): string => `

---
(Added by the user's own live-status panel, which shows them your progress.)
- In the text before your first tool call, and again whenever you are clearly further along, write one line of its own: STATUS: <percent done> % | <what you are doing now, at most 8 words, in English>
- If you end up with concrete, optional next steps the user might want, put at most 3 at the very end of your final report, however you hand it in, each on a line of its own: SUGGESTION: <one self-contained sentence in English, worded as an instruction, not a question>. Leave them out if you have none.
- Leave all of these lines out where your task asks for a fixed output format. They change nothing else about your task.`

/** The newest progress line in what an agent wrote so far. */
export const progressIn = (said: string): { percent: number; doing: string } | undefined => {
  const last = [...said.matchAll(/^[^\p{L}\n]*STATUS[^\p{L}\d\n]*(\d{1,3})\s*%[ \t]*[|:–—-]?[ \t]*(.*)$/gmu)].at(-1)
  if (!last) return undefined
  return { percent: Math.max(0, Math.min(99, Number(last[1]))), doing: (last[2] ?? '').replace(/[*`]+/g, '').trim() }
}

// `SUGGESTION:`, and what an agent makes of it in its own words: `Improvement suggestion 1:`.
const SUGGESTS = /^[^\p{L}\n]*(?:improvement )?SUGGESTION(?:[ \t]*\d+)?[*`]*[ \t]*:/iu

/** The first sentence of a report that says something: no heading, no progress line. */
export const reportIn = (answer: string): string =>
  (answer.split('\n').find(l => /\p{L}{2}/u.test(l) && !/^\s*#|^[^\p{L}]*STATUS/u.test(l) && !SUGGESTS.test(l)) ?? '')
    .replace(/^\s*(?:[-*•>]|\d+\.)\s+/, '')
    .replace(/[*`]+/g, '')
    .trim()

export const suggestionsIn = (answer: string): string[] =>
  answer
    .split('\n')
    .filter(l => SUGGESTS.test(l))
    .map(l => l.replace(SUGGESTS, '').replace(/^[*`\s]+|[*`\s]+$/g, ''))
    .filter(Boolean)
    .slice(0, 5)

export const median = (list: number[]): number | undefined => {
  const sorted = [...list].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

export type Rest = Row['rest']

/**
 * An estimate. An agent's own percentage, from 20 % on, is carried forward at the pace so far; early on, how long agents
 * of its type usually took counts for more. With neither there is none.
 */
export const restOf = (a: Agent, now: number, typical: number | undefined): Rest => {
  const elapsed = Math.max(0, now - a.startedAt)
  const share = (a.percent ?? 0) / 100
  const own = share >= 0.2 && a.percentAt !== undefined ? Math.max(1, a.percentAt - a.startedAt) / share : undefined
  const total = own !== undefined && typical !== undefined ? own * share + typical * (1 - share) : (own ?? typical)
  if (total === undefined) return a.percent === undefined ? {} : { share }
  return { ms: total - elapsed, share: Math.max(share, Math.min(0.95, elapsed / total)) }
}

/** The main conversation's, from its plan: the steps left, at the pace of the ones this turn finished. */
export const restOfPlan = (s: Status, steps: Step[], now: number): Rest => {
  if (!steps.length) return {}
  const done = steps.filter(x => x.status === 'completed').length
  const share = done / steps.length
  const finished = done - (s.stepsBefore ?? 0)
  if (finished < 1 || s.stepAt === undefined || done === steps.length) return { share }
  const pace = (s.stepAt - s.turnStartedAt) / finished
  return { ms: pace * (steps.length - done) - (now - s.stepAt), share }
}

export const restText = ({ ms }: Rest): string => {
  if (ms === undefined) return 'time left unknown'
  if (ms <= 0) return 'takes longer than estimated'
  if (ms < 10_000) return 'almost done'
  const about =
    ms < 90_000 ? `${Math.round(ms / 10_000) * 10} s` : ms < 5_400_000 ? `${Math.round(ms / 60_000)} min` : `${Math.round(ms / 3_600_000)} h`
  return `≈ ${about} left`
}
