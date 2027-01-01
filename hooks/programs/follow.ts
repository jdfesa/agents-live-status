// The agents of other programs at work in this project. A small child process (follow-linux.sh) follows the records these
// programs keep; nothing is asked of them, and nothing leaves the computer.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Others } from '../../types'
import { roleOf } from '../agents/roles'
import { lately } from '../agents/rows'
import { learn } from '../durations'
import { osName, stopStream } from '../system'
import { readAntigravity } from './antigravity'
import { readCodex } from './codex'
import { changed } from './told'
import type { Reader, Told } from './told'

const NONE: Others = { agents: [], calls: [] }
const others = atom({ plugin: 'live-status', key: 'others' } as const, NONE)

// Whose records can be read. Another program needs a reader here, and its part in follow-linux.sh.
const READERS: Partial<Record<string, Reader>> = { codex: readCodex, antigravity: readAntigravity }

/** What is known once one more line of the child is heard. */
export const heard = (known: Others, said: string, now: number): Others => {
  const [program = '', session, worktree, json] = said.split('\t')
  const reader = READERS[program]
  if (!session || !reader) return known
  const id = `${program}-${session}`
  const agent = known.agents.find(a => a.id === id)
  const was: Told | undefined = agent && { agent, calls: known.calls.filter(c => c.agentId === id) }
  let next: Told | undefined
  // Gone without a word: it was broken off.
  if (json === 'END') next = was?.agent.state === 'running' ? changed(was, { state: 'failed', endedAt: now }) : undefined
  else {
    try {
      const record = JSON.parse(json ?? '')
      next = record && reader(was, record, Date.parse(record.timestamp ?? record.created_at) || now, id)
    } catch {
      return known
    }
  }
  if (!next) return known
  // Over is over: no call of it still runs.
  const calls = next.agent.state === 'running' ? next.calls : next.calls.map(c => (c.state === 'running' ? { ...c, state: 'failed' as const, endedAt: next.agent.endedAt ?? now } : c))
  const own = { ...next.agent, role: roleOf('', next.agent.description, next.agent.task ?? ''), ...(worktree && { worktree }) }
  return {
    agents: agent && agent.startedAt === own.startedAt ? known.agents.map(a => (a.id === id ? own : a)) : lately([...known.agents.filter(a => a.id !== id), own], 20),
    calls: [...known.calls.filter(c => c.agentId !== id), ...calls].slice(-400),
  }
}

export async function othersNow($: EngineInterface): Promise<Others> {
  return read($, others)
}

/** With a new task of the person's, what is over is no longer listed. */
export async function forgetOver($: EngineInterface): Promise<void> {
  await update($, others, known => {
    const agents = known.agents.filter(a => a.state === 'running')
    return agents.length === known.agents.length ? known : { agents, calls: known.calls.filter(c => agents.some(a => a.id === c.agentId)) }
  })
}

let watcher: { root: string; stop: () => void } | null = null

/** Starts following in the session's folder; called again, it only acts where the folder changed or the child is gone. */
export async function followOthers($: EngineInterface): Promise<void> {
  try {
    const root = await $.session.cwd()
    if (watcher?.root === root || (await osName($)) !== 'linux') return
    const { CLAUDE_PLUGIN_ROOT: home } = await $.process.hookEnv()
    if (!home) return
    watcher?.stop()
    const stream = $.process.spawn({ argv: ['bash', `${home}/hooks/programs/follow-linux.sh`, root] })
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
          if (a.by && a.state === 'done' && a.endedAt !== undefined && before.find(b => b.id === a.id)?.state === 'running') await learn($, a.by, a.endedAt - a.startedAt)
      }
    } finally {
      if (watcher === own) watcher = null
    }
  } catch (error) {
    $.ui.log(`Other programs: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
  }
}
