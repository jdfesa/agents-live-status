// Who is at work, on what, and what is done and still to come: the lines of a card before they are drawn. Pure functions.
// How the last turn ended, as the state keeps it.
import type { Agent, Call, Item, Mood, Row, Status, Step } from '../../types'
import { labelOf, nameOf, time } from '../draw'
import { tr } from '../lang'
import type { Both } from '../lang'
import { median, restOf, restOfPlan } from './progress'
import { nameOfAgent, roleName } from './roles'

const OUTCOME: Record<string, Both> = {
  fertig: ['finished', 'fertig'],
  abgebrochen: ['stopped', 'abgebrochen'],
  abgelehnt: ['declined', 'abgelehnt'],
  'API-Fehler': ['failed: API error', 'API-Fehler'],
}
const outcomeText = (outcome: string): string => {
  const known = OUTCOME[outcome]
  return known ? tr(...known) : outcome
}

/** The state of a step, in a word. */
export const stateText = (state: Item['state']): string =>
  state === 'fertig' ? tr('done', 'fertig') : state === 'fehler' ? tr('failed', 'fehler') : tr('open', 'offen')

/** How long a finished agent stays to celebrate. */
export const LINGER = 8000
const MOST = 8
/** A tool that runs this long is time for a coffee. */
export const COFFEE = 20_000

export const isBusy = (d: Row): boolean => d.mood !== 'fertig' && d.mood !== 'fehler' && d.mood !== 'schläft'

export const isLingering = (a: Agent, now: number): boolean => a.endedAt !== undefined && now - a.endedAt < LINGER

// Between two calls it is the model that works: they think.
const moodAt = (call: Call | undefined, now: number): Mood => (!call ? 'denkt' : now - call.startedAt >= COFFEE ? 'kaffee' : 'arbeitet')
const isAsked = (s: Status, id: string | undefined): boolean => s.phase === 'freigabe' && s.askedBy === id

/** Every agent at work, and whoever has just finished. */
export const agentRows = (s: Status, running: Call[], agents: Agent[], typical: Record<string, number[]>, now: number): Row[] => {
  return agents.flatMap((a): Row[] => {
    const isRunning = a.state === 'läuft'
    if (!isRunning && !isLingering(a, now)) return []
    return [{
      id: a.id,
      ...(a.by && { by: a.by }),
      role: a.role ?? 'allround',
      mood: isAsked(s, a.id) && isRunning ? 'fragt' : isRunning ? (a.by ? 'arbeitet' : moodAt(running.find(c => c.agentId === a.id), now)) : a.state === 'fertig' ? 'fertig' : 'fehler',
      name: nameOfAgent(a),
      note: [!a.by && a.description, a.worktree && `worktree ${a.worktree}`].filter(Boolean).join(' · ') || a.model,
      doing: isAsked(s, a.id) && isRunning
        ? tr('Needs your approval', 'Braucht deine Freigabe')
        : isRunning
          ? a.doing || a.last || tr('Just getting started', 'Legt gerade los')
          : a.state === 'fertig'
            ? a.report || tr('Done!', 'Fertig!')
            : tr('Did not work out', 'Hat nicht geklappt'),
      clock: time((a.endedAt ?? Math.max(now, a.startedAt)) - a.startedAt),
      ...(isRunning && { ticks: Math.max(0, now - a.startedAt) }),
      rest: isRunning ? restOf(a, now, median(typical[a.type ?? ''] ?? [])) : { share: a.state === 'fertig' ? 1 : 0 },
    }]
  }).slice(0, MOST)
}

/** The main conversation, always; then every agent at work, and whoever has just finished. */
export const rowsOf = (
  s: Status,
  steps: Step[],
  running: Call[],
  agents: Agent[],
  typical: Record<string, number[]>,
  now: number,
): Row[] => {
  const rows: Row[] = []
  const isInTurn = s.turnStartedAt > 0 && s.turnEndedAt === undefined
  if (isInTurn || isAsked(s, undefined)) {
    const current = running.find(c => c.agentId === undefined)
    const tool = current ? [nameOf(current.tool), current.detail].filter(Boolean).join(' · ') : s.phase === 'freigabe' ? tr('Waiting for an agent', 'Wartet auf einen Agenten') : labelOf(s.phase)
    // In plain words where the plan has them; the tool in hand then stands beside.
    const step = steps.find(x => x.status === 'in_progress')?.content
    const asks = isAsked(s, undefined) && `${labelOf('freigabe')}: ${tr('please decide in the chat', 'bitte im Chat entscheiden')}`
    rows.push({
      id: 'chef',
      role: 'chef',
      mood: isAsked(s, undefined) ? 'fragt' : s.phase === 'schreibt' ? 'arbeitet' : moodAt(current, now),
      name: roleName('chef'),
      doing: asks || step || tool,
      note: asks ? step || s.prompt : step ? tool : s.prompt,
      clock: time(now - s.turnStartedAt),
      ticks: now - s.turnStartedAt,
      rest: restOfPlan(s, steps, now),
    })
  } else {
    rows.push({
      id: 'chef',
      role: 'chef',
      mood: 'schläft',
      name: roleName('chef'),
      doing: `${labelOf('bereit')} · ${s.outcome ? `${tr('Last task', 'Letzter Auftrag')} ${outcomeText(s.outcome)}` : tr('Just start typing', 'Schreib einfach los')}`,
      note: '',
      clock: s.turnEndedAt === undefined ? '' : time(s.turnEndedAt - s.turnStartedAt),
      rest: {},
    })
  }
  return [...rows, ...agentRows(s, running, agents, typical, now)].slice(0, MOST)
}

export type Work = { done: Item[]; next: Item[]; bar: ('ok' | 'bad' | 'now' | 'tr')[] }

/** The current task beyond those at work: what is through, in the order it happened, and what is still to come. */
export const workOf = (agents: Agent[], steps: Step[], isMainAtWork: boolean, now: number): Work => {
  const clockOf = (x: { startedAt?: number; endedAt?: number }): string =>
    x.startedAt === undefined || x.endedAt === undefined ? '' : time(x.endedAt - x.startedAt)
  const team = agents.filter(x => x.state === 'läuft' || !x.isPast)
  const list = steps.map((x, i) => ({ ...x, id: `step-${i}` })).filter(x => !x.isPast)
  const ended = [
    ...team.flatMap(x => (x.state === 'läuft' ? [] : [{ at: x.endedAt ?? 0, isShown: !isLingering(x, now), item: { id: x.id, title: x.by ? nameOfAgent(x) : `${nameOfAgent(x)} · ${x.description}`, state: x.state, clock: clockOf(x), agentId: x.id } }])),
    ...list.flatMap(x => (x.status !== 'completed' ? [] : [{ at: x.endedAt ?? 0, isShown: true, item: { id: x.id, title: x.content, state: 'fertig' as const, clock: clockOf(x) } }])),
  ].sort((x, z) => x.at - z.at)
  // The step in hand is what Claude's own line says; with Claude at rest it is open like the others.
  const next = list.filter(x => x.status === 'pending' || (x.status === 'in_progress' && !isMainAtWork))
  const atWork = team.filter(x => x.state === 'läuft').length + (isMainAtWork ? list.filter(x => x.status === 'in_progress').length : 0)
  return {
    done: ended.filter(x => x.isShown).map(x => x.item),
    next: next.map(x => ({ id: x.id, title: x.content, state: 'offen', clock: '' })),
    bar: [...ended.map(x => (x.item.state === 'fertig' ? ('ok' as const) : ('bad' as const))), ...Array<'now'>(atWork).fill('now'), ...next.map(() => 'tr' as const)],
  }
}
