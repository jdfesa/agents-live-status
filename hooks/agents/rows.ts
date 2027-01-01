// Who is at work, on what, and what is done and still to come: the lines of a card before they are drawn. Pure functions.
import type { Agent, Call, Item, Mood, Row, Status, Step } from '../../types'
import { labelOf, nameOf, time } from '../draw'
import { runsOn } from '../models'
import { median, restOf, restOfPlan } from './progress'
import { nameOfAgent, roleName } from './roles'

/** How long a finished agent stays to celebrate. */
export const LINGER = 8000
/** A tool that runs this long is time for a coffee. */
export const COFFEE = 20_000

export const isBusy = (d: Row): boolean => d.mood !== 'done' && d.mood !== 'failed' && d.mood !== 'asleep'

/** Of a long list what is at work, however much that is, and the newest of the rest. */
export const lately = (agents: Agent[], most: number): Agent[] => agents.filter((a, i) => a.state === 'running' || i >= agents.length - most)

export const isLingering = (a: Agent, now: number): boolean => a.endedAt !== undefined && now - a.endedAt < LINGER

// Between two calls it is the model that works: they think.
const moodAt = (call: Call | undefined, now: number): Mood => (!call ? 'thinking' : now - call.startedAt >= COFFEE ? 'coffee' : 'working')
const isAsked = (s: Status, id: string | undefined): boolean => s.phase === 'approval' && s.askedBy === id

/** Every agent at work, and whoever has just finished. */
export const agentRows = (s: Status, running: Call[], agents: Agent[], typical: Record<string, number[]>, now: number): Row[] => {
  return agents.flatMap((a): Row[] => {
    const isRunning = a.state === 'running'
    if (!isRunning && !isLingering(a, now)) return []
    return [{
      id: a.id,
      ...(a.by && { by: a.by }),
      role: a.role ?? 'general',
      mood: isAsked(s, a.id) && isRunning ? 'asking' : isRunning ? (a.by ? 'working' : moodAt(running.find(c => c.agentId === a.id), now)) : a.state === 'done' ? 'done' : 'failed',
      name: nameOfAgent(a),
      // The worktree first: where room is short the end is cut off, and who works where must not be lost.
      note: [a.worktree && `worktree ${a.worktree}`, a.description].filter(Boolean).join(' · ') || a.model,
      runs: runsOn(a.model, a.effort),
      doing: isAsked(s, a.id) && isRunning
        ? 'Needs your approval'
        : isRunning
          ? a.doing || a.last || 'Just getting started'
          : a.state === 'done'
            ? a.report || 'Done!'
            : 'Did not work out',
      clock: time((a.endedAt ?? Math.max(now, a.startedAt)) - a.startedAt),
      ...(isRunning && { ticks: Math.max(0, now - a.startedAt) }),
      rest: isRunning ? restOf(a, now, median(typical[a.type ?? ''] ?? [])) : { share: a.state === 'done' ? 1 : 0 },
    }]
  })
}

/** The main conversation, always; then every agent at work, and whoever has just finished. */
export const rowsOf = (
  s: Status,
  steps: Step[],
  running: Call[],
  agents: Agent[],
  typical: Record<string, number[]>,
  now: number,
  runs = '',
): Row[] => {
  const rows: Row[] = []
  const isInTurn = s.turnStartedAt > 0 && s.turnEndedAt === undefined
  if (isInTurn || isAsked(s, undefined)) {
    const current = running.find(c => c.agentId === undefined)
    const tool = current ? [nameOf(current.tool), current.detail].filter(Boolean).join(' · ') : s.phase === 'approval' ? 'Waiting for an agent' : labelOf(s.phase)
    // In plain words where the plan has them; the tool in hand then stands beside.
    const step = steps.find(x => x.status === 'in_progress')?.content
    const asks = isAsked(s, undefined) && `${labelOf('approval')}: please decide in the chat`
    rows.push({
      id: 'lead',
      role: 'lead',
      mood: isAsked(s, undefined) ? 'asking' : s.phase === 'writing' ? 'working' : moodAt(current, now),
      name: roleName('lead'),
      doing: asks || step || tool,
      note: asks ? step || s.prompt : step ? tool : s.prompt,
      runs,
      clock: time(now - s.turnStartedAt),
      ticks: now - s.turnStartedAt,
      rest: restOfPlan(s, steps, now),
    })
  } else {
    rows.push({
      id: 'lead',
      role: 'lead',
      mood: 'asleep',
      name: roleName('lead'),
      doing: `${labelOf('ready')} · ${s.outcome ? `Last task ${s.outcome}` : 'Just start typing'}`,
      note: '',
      clock: s.turnEndedAt === undefined ? '' : time(s.turnEndedAt - s.turnStartedAt),
      rest: {},
    })
  }
  return [...rows, ...agentRows(s, running, agents, typical, now)]
}

export type Work = { done: Item[]; next: Item[]; bar: ('ok' | 'bad' | 'now' | 'tr')[] }

/** The current task beyond those at work: what is through, in the order it happened, and what is still to come. */
export const workOf = (agents: Agent[], steps: Step[], isMainAtWork: boolean, now: number): Work => {
  const clockOf = (x: { startedAt?: number; endedAt?: number }): string =>
    x.startedAt === undefined || x.endedAt === undefined ? '' : time(x.endedAt - x.startedAt)
  const team = agents.filter(x => x.state === 'running' || !x.isPast)
  const list = steps.map((x, i) => ({ ...x, id: `step-${i}` })).filter(x => !x.isPast)
  const ended = [
    ...team.flatMap(x => (x.state === 'running' ? [] : [{ at: x.endedAt ?? 0, isShown: !isLingering(x, now), item: { id: x.id, title: [nameOfAgent(x), x.description].filter(Boolean).join(' · '), state: x.state, clock: clockOf(x), agentId: x.id } }])),
    ...list.flatMap(x => (x.status !== 'completed' ? [] : [{ at: x.endedAt ?? 0, isShown: true, item: { id: x.id, title: x.content, state: 'done' as const, clock: clockOf(x) } }])),
  ].sort((x, z) => x.at - z.at)
  // The step in hand is what Claude's own line says; with Claude at rest it is open like the others.
  const next = list.filter(x => x.status === 'pending' || (x.status === 'in_progress' && !isMainAtWork))
  const atWork = team.filter(x => x.state === 'running').length + (isMainAtWork ? list.filter(x => x.status === 'in_progress').length : 0)
  return {
    done: ended.filter(x => x.isShown).map(x => x.item),
    next: next.map(x => ({ id: x.id, title: x.content, state: 'open', clock: '' })),
    bar: [...ended.map(x => (x.item.state === 'done' ? ('ok' as const) : ('bad' as const))), ...Array<'now'>(atWork).fill('now'), ...next.map(() => 'tr' as const)],
  }
}
