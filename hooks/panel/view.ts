// Everything the panel shows, gathered once for each drawing. The cards and the text panel both draw from this alone.
import type { EngineInterface } from 'claude-code'
import type { Call, ProgramId, Row } from '../../types'
import { agentRows, isBusy, rowsOf, workOf } from '../agents/rows'
import type { Work } from '../agents/rows'
import { chimesOn } from '../chime'
import { clockNow } from '../clock'
import { othersNow } from '../codex'
import { isBookkeeping, modelName } from '../draw'
import type { Pair } from '../draw'
import { typicalNow } from '../durations'
import { tr } from '../lang'
import { forecastOf, isUsing, limitRows } from '../limits'
import { PROGRAMS } from '../programs'
import { roadmapNow, waitingIn } from '../roadmap'
import { agentsNow, callsNow, planNow, statusNow, usageNow } from '../state'
import { suggestionsNow } from '../suggestions'
import { chosenNow } from './choices'

export const CALL_MARK: Record<Call['state'], [string, string]> = {
  läuft: ['●', '#D97757'],
  ok: ['✓', '#5fbf8f'],
  fehler: ['✗', '#D0453F'],
  abgelehnt: ['⊘', '#e5a50a'],
}

const countOf = (crew: Row[], work: Work): string => {
  const waiting = crew.filter(d => d.mood === 'fragt').length
  const atWork = crew.filter(isBusy).length - waiting
  const finished = work.bar.filter(x => x === 'ok').length
  const open = work.next.length
  return [
    atWork > 0 && `${atWork} ${tr('at work', 'aktiv')}`,
    waiting > 0 && `${waiting} ${tr('waiting', waiting === 1 ? 'wartet' : 'warten')}`,
    finished > 0 && `${finished} ${tr('done', 'fertig')}`,
    open > 0 && `${open} ${tr('open', 'offen')}`,
  ].filter(Boolean).join(' · ') || tr('nobody at work', 'niemand aktiv')
}

/** Another program at work here: it has a card of its own. */
export type Team = { by: ProgramId; name: string; color: Pair; crew: Row[]; work: Work; count: string }

/** `step`: how many milliseconds a clock goes on at once, where each second would be a drawing of its own. */
export async function viewOf($: EngineInterface, step: number) {
  const status = await statusNow($)
  const other = await othersNow($)
  const calls = [...(await callsNow($)).filter(c => !isBookkeeping(c.tool)), ...other.calls]
  const steps = await planNow($)
  const own = await agentsNow($)
  const usage = await usageNow($)
  const clock = await clockNow($)
  const at = Math.max(Math.floor(clock / step) * step, status.turnStartedAt)

  const running = calls.filter(c => c.state === 'läuft').reverse()
  const usual = await typicalNow($)
  const crew = rowsOf(status, steps, running, own, usual, at)
  const work = workOf(own, steps, crew[0]?.mood !== 'schläft', at)
  const teams = (Object.keys(PROGRAMS) as ProgramId[]).flatMap((by): Team[] => {
    const team = other.agents.filter(a => a.by === by)
    if (!team.length) return []
    const crew = agentRows(status, running, team, usual, at)
    const work = workOf(team, [], false, at)
    return [{ by, name: PROGRAMS[by].name, color: PROGRAMS[by].color, crew, work, count: countOf(crew, work) }]
  })
  const way = await roadmapNow($)
  return {
    clock, at, status, calls,
    agents: [...own, ...other.agents],
    model: usage.model,
    limits: limitRows(usage.limits ?? [], at),
    forecast: forecastOf(usage.limits ?? [], at),
    using: isUsing(status, own),
    crew, work, teams,
    count: countOf(crew, work),
    title: teams.length ? 'Claude' : tr('Agents', 'Agenten'),
    chosen: await chosenNow($),
    way, asks: waitingIn(way),
    ideas: await suggestionsNow($),
    isLoud: await chimesOn($),
  }
}
export type View = Awaited<ReturnType<typeof viewOf>>

/** What a click on a figure tells: what it was asked, and what it did last. */
export const aboutOf = ({ status, agents, calls, model }: View, id: string) => {
  const isMain = id === 'chef'
  const agent = agents.find(a => a.id === id)
  const own = calls.filter(c => (isMain ? c.agentId === undefined : c.agentId === id))
  return {
    // Only a conversation of Claude's own can be opened here.
    canView: !isMain && !agent?.by,
    task: (isMain ? status.prompt : agent?.task) || tr('No task text known.', 'Kein Auftragstext bekannt.'),
    model: modelName(isMain ? model : (agent?.model ?? '')),
    count: `${isMain ? status.calls : own.length} ${tr('calls', 'Aufrufe')}`,
    worktree: agent?.worktree && `worktree ${agent.worktree}`,
    report: agent?.report && `${tr('Result', 'Ergebnis')}: ${agent.report}`,
    last: own.slice(-3).reverse(),
  }
}
