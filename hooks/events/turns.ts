// The turns: of the main conversation, and of each agent, from the prompt to the answer.
// Whether the person has sent something since the last turn began.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, On } from 'claude-code'
import type { Phase } from '../../types'
import { QUICK, chime } from '../chime'
import { setClock } from '../clock'
import { showWaitingPane } from '../pane'
import { apart } from '../parts'
import { doneIn } from '../plan'
import { forgetOver } from '../programs/follow'
import { agentsNow, changeAgents, changeCalls, changePlan, changeStatus, changeUsage, planNow, statusNow, usageNow } from '../state'
import { short } from '../words'
import { lookAround, measure } from './session'
import { endAgent, hearProgress, wakeAgent } from './spawns'

const isNewTask = atom({ plugin: 'live-status', key: 'isNewTask' } as const, false)

// The messages that nobody typed.
const AUTOMATIC = [
  'task-notification', 'scheduled-trigger', 'peer', 'peer-send-message', 'coordinator', 'observer', 'observer-activity', 'auto-continuation', 'plugin',
]

async function setPhase($: EngineInterface, phase: Phase): Promise<void> {
  if ((await statusNow($)).phase !== phase) await changeStatus($, prev => ({ ...prev, phase }))
}

// How hard the model is asked to think can change with each step.
async function noteEffort($: EngineInterface, id: string | undefined, effort: string | undefined): Promise<void> {
  if (id === undefined) {
    if ((await usageNow($)).effort !== effort) await changeUsage($, prev => ({ ...prev, effort }))
  } else if ((await agentsNow($)).some(a => a.id === id && a.effort !== effort)) await changeAgents($, list => list.map(a => (a.id === id ? { ...a, effort } : a)))
}

// With a new task, what is through is no longer listed.
async function clearAway($: EngineInterface): Promise<void> {
  await update($, isNewTask, () => false)
  await forgetOver($)
  await changeAgents($, list => list.map(a => (a.state === 'running' ? a : { ...a, isPast: true as const })))
  // A finished plan goes; of an unfinished one what is left stays.
  await changePlan($, prev =>
    prev.every(x => x.status === 'completed') ? [] : prev.map(x => (x.status === 'completed' ? { ...x, isPast: true as const } : x)),
  )
}

async function beginTurn($: EngineInterface, text: string): Promise<void> {
  lookAround($)
  const at = await $.clock.now()
  await setClock($, at)
  // Of the last turn's own calls none still runs: one that seems to ended unheard.
  await changeCalls($, list => (list.some(c => c.state === 'running' && c.agentId === undefined) ? list.filter(c => c.state !== 'running' || c.agentId !== undefined) : list))
  if (await read($, isNewTask)) await clearAway($)
  const stepsBefore = doneIn(await planNow($))
  await changeStatus($, prev => ({ phase: 'waiting', prompt: (/^<(agent-message|task-notification)\b/.test(text) ? '' : short(text, 140)) || prev.prompt, turnStartedAt: at, calls: 0, outcome: '', stepsBefore }))
}

async function endTurn($: EngineInterface, reason: 'answer' | 'aborted' | 'refusal' | 'error', at: number): Promise<void> {
  const outcome = { answer: 'finished', aborted: 'stopped', refusal: 'declined', error: 'failed: API error' }[reason]
  const { turnStartedAt } = await statusNow($)
  await changeStatus($, prev => ({ ...prev, phase: 'ready', turnEndedAt: at, outcome }))
  // With helpers still at work it is not over yet.
  const isOver = reason !== 'aborted' && !(await agentsNow($)).some(a => a.state === 'running')
  if (isOver && at - turnStartedAt >= QUICK) void chime($, 'done')
  await measure($)
}

export const turns = (on: On): void => {
  // A turn also starts by itself, when a background agent reports: only the person's own message begins a new list.
  on('prompt.submit', ($, e, next) => apart($, 'Panel', e, next, async pass => {
    const isPersons = !AUTOMATIC.includes(e.origin.kind)
    if (isPersons && !e.isMeta && !e.command) await update($, isNewTask, () => true)
    if (isPersons) await showWaitingPane($)
    return pass(e)
  }))

  on('turn.start', ($, e, next) => apart($, 'Panel', e, next, async pass => {
    if (e.agentId === undefined) await beginTurn($, e.text)
    else await wakeAgent($, e.agentId)
    return pass(e)
  }))

  on('turn.step', async function* ($, e, next) {
    const isMain = e.agentId === undefined
    if (isMain) await setPhase($, 'waiting')
    await noteEffort($, e.agentId, e.effort === undefined ? undefined : String(e.effort))
    const stream = next(e)
    let item = await stream.next()
    let seen: Phase = 'waiting'
    let said = ''
    while (!item.done) {
      const kind = item.value.kind
      const phase: Phase | null = kind === 'thinking' ? 'thinking' : kind === 'text' ? 'writing' : null
      if (isMain && phase && phase !== seen) {
        seen = phase
        await setPhase($, phase)
      }
      if (!isMain && item.value.kind === 'text') said += item.value.text
      yield item.value
      item = await stream.next()
    }
    if (e.agentId !== undefined) await hearProgress($, e.agentId, said)
    if (isMain) await measure($)
    return item.value
  })

  on('turn.complete', ($, e, next) => apart($, 'Panel', e, next, async pass => {
    const at = await $.clock.now()
    if (e.agentId !== undefined) await endAgent($, e.agentId, e.reason, e.answer, at)
    else await endTurn($, e.reason, at)
    await setClock($, at)
    return pass(e)
  }))
}
