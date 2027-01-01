// Claude's own agents: from being sent off to the report they hand in.
// What each agent handed in as its report. Where it does so with a tool, its last answer is empty or a mere aside.
import type { EngineInterface, On } from 'claude-code'
import type { Agent } from '../../types'
import { brief, progressIn, reportIn } from '../agents/progress'
import { nextNr, roleOf } from '../agents/roles'
import { lately } from '../agents/rows'
import { learn } from '../durations'
import { agentsNow, changeAgents, changeCalls } from '../state'
import { collect } from '../suggestions'
import { short } from '../words'

const HANDS_IN = 'SubagentHandback'
const handedIn = new Map<string, string>()
export const noteReport = (id: string, tool: string, input: Record<string, unknown>): void => {
  if (tool === HANDS_IN && typeof input.message === 'string') handedIn.set(id, input.message)
}

/** The last call of an agent, in a word. */
export async function noteLast($: EngineInterface, id: string, last: string): Promise<void> {
  await changeAgents($, list => list.map(a => (a.id === id ? { ...a, last } : a)))
}

/** An agent's own words on how far it is. */
export async function hearProgress($: EngineInterface, id: string, said: string): Promise<void> {
  const told = progressIn(said)
  if (!told) return
  const at = await $.clock.now()
  const doing = short(told.doing, 90)
  await changeAgents($, list =>
    list.map(a =>
      a.id === id && (a.percent !== told.percent || a.doing !== doing)
        ? { ...a, percent: told.percent, percentAt: a.percent === told.percent ? (a.percentAt ?? at) : at, doing }
        : a,
    ),
  )
}

/** An agent woken by a message starts a new run. */
export async function wakeAgent($: EngineInterface, id: string): Promise<void> {
  const at = await $.clock.now()
  await changeAgents($, list =>
    list.map(a => {
      if (a.id !== id || a.state === 'running') return a
      const { endedAt: _ended, percent: _percent, percentAt: _at, doing: _doing, isPast, ...rest } = a
      // Back from an earlier task, its number may be taken by now.
      return { ...rest, ...(isPast && { nr: nextNr(list, a) }), startedAt: at, state: 'running', last: '' }
    }),
  )
}

export async function endAgent($: EngineInterface, id: string, reason: string, said: string, at: number): Promise<void> {
  const answer = handedIn.get(id) ?? said
  handedIn.delete(id)
  const hasAnswered = reason === 'answer'
  const agent = (await agentsNow($)).find(a => a.id === id)
  if (agent && hasAnswered) {
    await collect($, agent, answer)
    await learn($, agent.type ?? 'general-purpose', at - agent.startedAt)
  }
  await changeAgents($, list =>
    list.map(a => (a.id === id ? { ...a, endedAt: at, state: hasAnswered ? 'done' : 'failed', report: short(reportIn(answer), 160) } : a)),
  )
}

// How an agent that no longer works ended, by the status the session lists it with.
const ENDED: Readonly<Record<string, 'done' | 'failed'>> = { completed: 'done', idle: 'done', failed: 'failed', killed: 'failed' }

// Checks the agents shown at work against the session's own list: one can end unheard, such as while this plugin reloads.
// When it ended is not known, so it is ticked off without a time; one the session no longer knows is not listed any more.
export async function settleAgents($: EngineInterface): Promise<void> {
  const before = (await agentsNow($)).filter(a => a.state === 'running')
  if (!before.length) return
  const listed = new Map((await $.agent.list()).map(a => [a.id, a.status as string]))
  const over = new Map(before.filter(a => !listed.has(a.id) || ENDED[listed.get(a.id)!]).map(a => [a.id, a.startedAt]))
  if (!over.size) return
  await changeAgents($, list =>
    list.map(a => {
      // Ended or woken again in the meantime, what was heard of it is newer than the list.
      if (a.state !== 'running' || over.get(a.id) !== a.startedAt) return a
      const how = ENDED[listed.get(a.id) ?? '']
      return how ? { ...a, state: how } : { ...a, state: 'failed' as const, isPast: true as const }
    }),
  )
  const working = new Set((await agentsNow($)).filter(a => a.state === 'running').map(a => a.id))
  await changeCalls($, list => list.filter(c => c.state !== 'running' || c.agentId === undefined || !over.has(c.agentId) || working.has(c.agentId)))
}

// The name of the worktree an agent works in, where that is not the session's own folder.
async function worktreeOf($: EngineInterface, id: string | undefined): Promise<string | undefined> {
  const cwd = (await $.agent.list().catch(() => [])).find(a => a.id === id)?.cwd
  if (cwd === undefined || cwd === (await $.session.cwd())) return undefined
  return short(cwd.split(/[\\/]/).at(-1) ?? '', 60)
}

export const spawns = (on: On): void => {
  on('agent.spawn', async ($, e, next) => {
    // A workflow's agents answer to a script and a resumed one has its task already: neither is asked for more.
    const isAsked = e.workflow === undefined && e.resume === undefined
    const started = await next(isAsked ? { ...e, prompt: `${e.prompt}${brief()}` } : e)
    if (started.deny !== undefined) return started
    const at = await $.clock.now()
    const worktree = await worktreeOf($, started.agentId)
    const agent: Agent = {
      id: started.agentId ?? e.tool_use_id,
      ...(worktree && { worktree }),
      description: short(e.description || e.subagentType, 90),
      model: started.model,
      startedAt: at,
      state: 'running',
      last: '',
      type: e.subagentType,
      role: roleOf(e.subagentType, e.description, e.prompt),
      task: short(e.prompt, 280),
    }
    await changeAgents($, list => lately([...list.filter(a => a.id !== agent.id), { ...agent, nr: nextNr(list, agent) }], 30))
    return started
  })
}
