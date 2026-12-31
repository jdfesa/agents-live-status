// What this session does right now, as every part of the plugin reads and changes it.
// The engine wants a value declared in the very file that reads it: so each one is declared here, once, and the other
// files go through these functions. A value only one part needs is declared in that part's own file.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Agent, Call, Status, Step, Usage } from '../types'

const idle: Status = { phase: 'bereit', prompt: '', turnStartedAt: 0, calls: 0, outcome: '' }
const status = atom({ plugin: 'live-status', key: 'status' } as const, idle)
const calls = atom({ plugin: 'live-status', key: 'calls' } as const, [])
const plan = atom({ plugin: 'live-status', key: 'plan' } as const, [])
const agents = atom({ plugin: 'live-status', key: 'agents' } as const, [])
const usage = atom({ plugin: 'live-status', key: 'usage' } as const, { model: '' })

/** The turn: its phase, what was asked, and how the last one ended. */
export async function statusNow($: EngineInterface): Promise<Status> {
  return read($, status)
}
export async function changeStatus($: EngineInterface, change: (prev: Status) => Status): Promise<void> {
  await update($, status, change)
}

/** The tool calls of the main conversation and of its agents, the newest last. */
export async function callsNow($: EngineInterface): Promise<Call[]> {
  return read($, calls)
}
export async function changeCalls($: EngineInterface, change: (list: Call[]) => Call[]): Promise<void> {
  await update($, calls, change)
}

/** The steps of the current task. */
export async function planNow($: EngineInterface): Promise<Step[]> {
  return read($, plan)
}
export async function changePlan($: EngineInterface, change: (list: Step[]) => Step[]): Promise<void> {
  await update($, plan, change)
}

/** Claude's own agents. Those of other programs are kept by the part that listens to that program. */
export async function agentsNow($: EngineInterface): Promise<Agent[]> {
  return read($, agents)
}
export async function changeAgents($: EngineInterface, change: (list: Agent[]) => Agent[]): Promise<void> {
  await update($, agents, change)
}

/** The model, and how much of the plan's limits is used. */
export async function usageNow($: EngineInterface): Promise<Usage> {
  return read($, usage)
}
export async function changeUsage($: EngineInterface, change: (prev: Usage) => Usage): Promise<void> {
  await update($, usage, change)
}
