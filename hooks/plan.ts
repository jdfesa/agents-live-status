// The steps of the current task, kept in step with the desktop app's task list and the todo tool. Pure functions.
import type { Step } from '../types'
import { short } from './words'

const stepsFrom = (items: unknown[]): Step[] =>
  items.slice(0, 40).map(x => {
    const { content, status } = (x ?? {}) as Partial<Step>
    return {
      content: short(String(content ?? ''), 120),
      status: status === 'completed' || status === 'in_progress' ? status : 'pending',
    }
  })

export const planFrom = (prev: Step[], tool: string, input: Record<string, unknown>): Step[] => {
  if (tool === 'TodoWrite' && Array.isArray(input.todos)) return stepsFrom(input.todos)
  // The app checks its list off when the turn is wrapped up.
  if (tool === 'mcp__ccd_turn__wrap_up') return prev.map(s => ({ ...s, status: 'completed' }))
  if (tool !== 'mcp__ccd_turn__update_plan') return prev
  if (Array.isArray(input.items)) return stepsFrom(input.items)
  let list = prev.map(s => ({ ...s }))
  if (input.advance === true) {
    const at = list.findIndex(s => s.status === 'in_progress')
    if (at >= 0) list[at] = { ...list[at]!, status: 'completed' }
    const after = list.findIndex(s => s.status === 'pending')
    if (after >= 0) list[after] = { ...list[after]!, status: 'in_progress' }
  }
  const done = Array.isArray(input.done) ? (input.done as number[]) : []
  list = list.map((s, i) => (done.includes(i + 1) ? { ...s, status: 'completed' } : s))
  if (typeof input.start === 'number') {
    const start = input.start
    list = list.map((s, i) => (i + 1 === start ? { ...s, status: 'in_progress' } : s))
  }
  return list
}

/** When each step was begun and finished, carried from one state of the plan to the next. */
export const stampSteps = (before: Step[], after: Step[], now: number): Step[] =>
  after.map(({ content, status }) => {
    const old = before.find(x => x.content === content)
    const startedAt = old?.startedAt ?? (status === 'in_progress' ? now : undefined)
    if (status !== 'completed') return { content, status, ...(startedAt !== undefined && { startedAt }) }
    return {
      content,
      status,
      endedAt: old?.endedAt ?? now,
      ...(startedAt !== undefined && { startedAt }),
      ...(old?.isPast && { isPast: true as const }),
    }
  })

/** How many steps are done. */
export const doneIn = (list: Step[]): number => list.filter(x => x.status === 'completed').length
