// The tool calls: each one from its request to its result, and the wait for an approval in between.
// The tools that change no file: after one of these the road map is still the same.
import type { EngineInterface, On } from 'claude-code'
import type { Call } from '../../types'
import { chime } from '../chime'
import { setClock } from '../clock'
import { isBookkeeping, nameOf } from '../draw'
import { apart } from '../parts'
import { doneIn, planFrom, stampSteps } from '../plan'
import { readRoadmap } from '../roadmap'
import { callsNow, changeCalls, changePlan, changeStatus, planNow } from '../state'
import { describe } from '../words'
import { noteLast, noteReport } from './spawns'

const ONLY_READS = /^(Read|Grep|Glob|LSP|ToolSearch|WebFetch|WebSearch|AskUserQuestion)$/

// Ends "waiting for approval" once the asked call runs or is over, a subagent's too.
async function endApproval($: EngineInterface): Promise<void> {
  const isBusy = (await callsNow($)).some(c => c.state === 'running' && c.agentId === undefined)
  await changeStatus($, prev => {
    if (prev.phase !== 'approval') return prev
    const isInTurn = prev.turnStartedAt > 0 && prev.turnEndedAt === undefined
    return { ...prev, phase: !isInTurn ? 'ready' : isBusy ? 'tool' : 'waiting' }
  })
}

// A call of the main conversation's: it counts, and one that keeps the task list changes the plan.
async function beginOwn($: EngineInterface, tool: string, input: Record<string, unknown>, at: number): Promise<void> {
  await changeStatus($, prev => ({ ...prev, phase: 'tool', calls: prev.calls + (isBookkeeping(tool) ? 0 : 1) }))
  const before = await planNow($)
  const planned = planFrom(before, tool, input)
  if (planned === before) return
  const after = stampSteps(before, planned, at)
  await changePlan($, () => after)
  // A new list starts the count anew; a finished step sets the pace.
  const isNew = Array.isArray(input.items) && !before.some(x => after.some(y => y.content === x.content))
  await changeStatus($, prev => ({
    ...prev,
    ...(isNew && { stepsBefore: doneIn(after) }),
    ...(doneIn(after) !== doneIn(before) && { stepAt: at }),
  }))
}

async function endOwn($: EngineInterface, tool: string): Promise<void> {
  if (!ONLY_READS.test(tool) && !isBookkeeping(tool)) await readRoadmap($)
  const isOpen = (await callsNow($)).some(c => c.state === 'running' && c.agentId === undefined)
  await changeStatus($, prev => ({ ...prev, phase: prev.phase === 'ready' ? prev.phase : isOpen ? 'tool' : 'waiting' }))
}

export const calls = (on: On): void => {
  on('tool.call', ($, e, next) => apart($, 'Panel', e, next, async pass => {
    const input = e as unknown as Record<string, unknown>
    const at = await $.clock.now()
    const call: Call = { id: e.tool_use_id, tool: e.tool, detail: describe(input), agentId: e.agentId, startedAt: at, state: 'running' }
    await changeCalls($, list => [...list, call].slice(-100))
    await setClock($, at)
    if (String(e.tool) === 'AskUserQuestion') void chime($, 'ask')
    if (e.agentId === undefined) await beginOwn($, e.tool, input, at)
    else await noteLast($, e.agentId, [nameOf(e.tool), call.detail].filter(Boolean).join(' · '))

    let state: Call['state'] = 'failed'
    try {
      const ran = await pass(e)
      state = ran.deny !== undefined ? 'denied' : ran.isError ? 'failed' : 'ok'
      if (state === 'ok' && e.agentId !== undefined) noteReport(e.agentId, e.tool, input)
      return ran
    } finally {
      const end = await $.clock.now()
      await changeCalls($, list => list.map(c => (c.id === call.id ? { ...c, state, endedAt: end } : c)))
      if (e.agentId === undefined) await endOwn($, e.tool)
      else await endApproval($)
    }
  }))

  // Fires once a call is allowed: the wait for the person is over, and the clock counts the run alone.
  on('tool.run', async ($, e, next) => {
    const at = await $.clock.now()
    await changeCalls($, list => list.map(c => (c.id === e.tool_use_id ? { ...c, startedAt: at } : c)))
    await endApproval($)
    return next(e)
  })

  on('classic.PermissionRequest', async ($, e, next) => {
    const askedBy = e.agent_id
    await changeStatus($, ({ askedBy: _before, ...prev }) => ({ ...prev, phase: 'approval', ...(askedBy !== undefined && { askedBy }) }))
    void chime($, 'ask')
    return next(e)
  })
}
