// What a session of another program is to the panel: one agent, and its calls. Pure functions.
import type { Agent, Call, ProgramId } from '../../types'
import { reportIn } from '../agents/progress'
import { short } from '../words'

export type Told = { agent: Agent; calls: Call[] }

/** Reads one record of a program: what is known of the session from then on, or nothing where it says nothing new. */
export type Reader = (was: Told | undefined, record: any, at: number, id: string) => Told | undefined

/** One clean line of at most this many characters. Of a link in Markdown only its words are left. */
export const line = (x: unknown, max: number): string =>
  short(String(x ?? '').slice(0, max * 8).replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1'), max)

/** A new task of the person's: the session starts anew, and keeps its model alone. */
export const begun = (was: Told | undefined, by: ProgramId, id: string, at: number, task = ''): Told => ({
  agent: { model: '', ...(was && { model: was.agent.model, effort: was.agent.effort }), ...titled(task), id, by, type: by, startedAt: at, state: 'running', last: '' },
  calls: [],
})

/** A task as given, and its first line that says something as the title. */
export const titled = (task: string): { description: string; task: string } => ({
  description: line(task.split('\n').find(l => /\p{L}{2}/u.test(l))?.replace(/^[#\s*-]+/, ''), 90),
  task: line(task, 280),
})

export const changed = (was: Told, next: Partial<Agent>): Told => ({ ...was, agent: { ...was.agent, ...next } })

/** What it says while it works. */
export const doingIn = (said: string): string => line(said.split('\n')[0]?.replace(/[*`]+/g, ''), 90)

export const finished = (was: Told, at: number, answer: string): Told => changed(was, { state: 'done', endedAt: at, report: line(reportIn(answer), 160) })
