// The Codex sessions at work in this project, shown among Claude's own agents. A small child process (codex-linux.sh)
// follows the records Codex keeps; nothing is asked of Codex, and nothing leaves the computer.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Agent, Call, Others } from '../types'
import { nextNr, reportIn, roleOf } from './agents'
import { learn } from './durations'
import { osName, stopStream } from './system'

const NONE: Others = { agents: [], calls: [] }
const others = atom({ plugin: 'live-status', key: 'others' } as const, NONE)

const line = (x: unknown, max: number): string => {
  // Of a link in Markdown only its words.
  const one = [...String(x ?? '').slice(0, max * 8).replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1').replace(/[\s\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}]+/gu, ' ').trim()]
  return one.length > max ? `${one.slice(0, max - 1).join('')}…` : one.join('')
}
const textOf = (item: any): string => (Array.isArray(item.content) ? item.content.map((c: any) => c?.text ?? '').join('\n') : '')

/** What Codex did, in the words of Claude's own tools. */
const callIn = (item: any): { tool: string; detail: string } | null => {
  switch (item.type) {
    case 'CommandExecution':
      return { tool: 'Bash', detail: item.parsed_cmd?.[0]?.cmd ?? (Array.isArray(item.command) ? item.command.at(-1) : '') }
    case 'FileChange':
      return { tool: 'Edit', detail: Object.keys(item.changes ?? {}).map(p => p.split('/').slice(-2).join('/')).join(', ') }
    case 'McpToolCall':
      return { tool: `mcp__${item.server}__${item.tool}`, detail: '' }
    case 'ImageView':
      return { tool: 'Read', detail: String(item.path ?? '').split('/').slice(-2).join('/') }
    case 'Extension':
      return item.query ? { tool: 'WebSearch', detail: item.query } : null
    default:
      return null
  }
}

/** What is known once one more line of the child is heard. */
export const heard = (known: Others, said: string, now: number): Others => {
  const [mark, session, json] = said.split('\t')
  if (!session || (mark !== 'CODEX' && mark !== 'ENDE')) return known
  const id = `codex-${session}`
  const old = known.agents.find(a => a.id === id)
  const change = (next: Partial<Agent>): Others => ({ ...known, agents: known.agents.map(a => (a.id === id ? { ...a, ...next } : a)) })
  // Gone without a word: it was broken off.
  if (mark === 'ENDE') return old?.state === 'läuft' ? change({ state: 'fehler', endedAt: now }) : known
  let record: any
  try {
    record = JSON.parse(json ?? '')
  } catch {
    return known
  }
  const { payload } = record ?? {}
  const at = Date.parse(record?.timestamp) || now
  if (payload?.type === 'task_started') {
    const { endedAt: _ended, doing: _doing, report: _report, ...before }: Partial<Agent> = old ?? {}
    const agent: Agent = { description: '', model: '', role: 'allround', ...before, id, by: 'Codex', type: 'codex', startedAt: at, state: 'läuft', last: '' }
    return {
      agents: [...known.agents.filter(a => a.id !== id), { ...agent, nr: nextNr(known.agents, agent) }].slice(-20),
      calls: known.calls.filter(c => c.agentId !== id),
    }
  }
  if (!old) return known
  if (record?.type === 'turn_context') return change({ model: line(payload?.model, 40) })
  if (payload?.type === 'turn_aborted') return change({ state: 'fehler', endedAt: at })
  if (payload?.type === 'task_complete') return change({ state: 'fertig', endedAt: at, report: line(reportIn(String(payload.last_agent_message ?? '')), 160) })
  const item = payload?.type === 'item_completed' ? payload.item : null
  if (item?.type === 'UserMessage') {
    const task = textOf(item)
    const title = line(task.split('\n').find(l => /\p{L}{2}/u.test(l))?.replace(/^[#\s*-]+/, ''), 90)
    const role = roleOf('', title, task)
    return change({ description: title, task: line(task, 280), role, nr: nextNr(known.agents, { id, role }) })
  }
  if (item?.type === 'AgentMessage') return change({ doing: line(textOf(item).split('\n')[0]?.replace(/[*`]+/g, ''), 90) })
  const did = item && callIn(item)
  if (!did) return known
  const ms = (item.duration?.secs ?? 0) * 1000 + (item.duration?.nanos ?? 0) / 1e6
  const isBad = item.status === 'failed' || (typeof item.exit_code === 'number' && item.exit_code !== 0)
  const call: Call = { id: `${id}-${item.id}`, tool: did.tool, detail: line(did.detail, 90), agentId: id, startedAt: at - ms, endedAt: at, state: isBad ? 'fehler' : 'ok' }
  return { ...known, calls: [...known.calls, call].slice(-400) }
}

export async function othersNow($: EngineInterface): Promise<Others> {
  return read($, others)
}

/** With a new task of the person's, what is over is no longer listed. */
export async function forgetOver($: EngineInterface): Promise<void> {
  await update($, others, known => {
    const agents = known.agents.filter(a => a.state === 'läuft')
    return agents.length === known.agents.length ? known : { agents, calls: known.calls.filter(c => agents.some(a => a.id === c.agentId)) }
  })
}

let watcher: { root: string; stop: () => void } | null = null

/** Starts following in the session's folder; called again, it only acts where the folder changed or the child is gone. */
export async function watchCodex($: EngineInterface): Promise<void> {
  try {
    const root = await $.session.cwd()
    if (watcher?.root === root || (await osName($)) !== 'linux') return
    const { CLAUDE_PLUGIN_ROOT: home } = await $.process.hookEnv()
    if (!home) return
    watcher?.stop()
    const stream = $.process.spawn({ argv: ['bash', `${home}/hooks/codex-linux.sh`, root] })
    const own = { root, stop: () => stopStream(stream) }
    watcher = own
    // The child tells everything of the sessions under way anew.
    await update($, others, () => NONE)
    let rest = ''
    try {
      for await (const chunk of stream) {
        if (watcher !== own) return
        if (chunk.stream !== 'stdout') continue
        const lines = (rest + chunk.text).split('\n')
        rest = lines.pop() ?? ''
        if (!lines.length) continue
        const now = await $.clock.now()
        const before = (await read($, others)).agents
        await update($, others, known => lines.reduce((all, l) => heard(all, l, now), known))
        for (const a of (await read($, others)).agents)
          if (a.state === 'fertig' && a.endedAt !== undefined && before.find(b => b.id === a.id)?.state === 'läuft') await learn($, 'codex', a.endedAt - a.startedAt)
      }
    } finally {
      if (watcher === own) watcher = null
    }
  } catch (error) {
    $.ui.log(`Codex: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
  }
}
