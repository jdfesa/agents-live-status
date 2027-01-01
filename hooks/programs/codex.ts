// Codex: what the records it keeps of a session say. It writes a step down once that step is over.
import { fileName } from '../words'
import { begun, changed, doingIn, finished, line, titled } from './told'
import type { Reader } from './told'

const textOf = (item: any): string => (Array.isArray(item.content) ? item.content.map((c: any) => c?.text ?? '').join('\n') : '')

// What it did, in the words of Claude's own tools.
const callIn = (item: any): { tool: string; detail: string } | null => {
  switch (item.type) {
    case 'CommandExecution':
      return { tool: 'Bash', detail: item.parsed_cmd?.[0]?.cmd ?? (Array.isArray(item.command) ? item.command.at(-1) : '') }
    case 'FileChange':
      return { tool: 'Edit', detail: Object.keys(item.changes ?? {}).map(fileName).join(', ') }
    case 'McpToolCall':
      return { tool: `mcp__${item.server}__${item.tool}`, detail: '' }
    case 'ImageView':
      return { tool: 'Read', detail: fileName(String(item.path ?? '')) }
    case 'Extension':
      return item.query ? { tool: 'WebSearch', detail: item.query } : null
    default:
      return null
  }
}

export const readCodex: Reader = (was, record, at, id) => {
  const { payload } = record
  if (payload?.type === 'task_started') return begun(was, 'codex', id, at)
  if (!was) return undefined
  if (record.type === 'turn_context') return changed(was, { model: line(payload?.model, 40), effort: line(payload?.effort, 10) })
  if (payload?.type === 'turn_aborted') return changed(was, { state: 'failed', endedAt: at })
  if (payload?.type === 'task_complete') return finished(was, at, String(payload.last_agent_message ?? ''))
  const item = payload?.type === 'item_completed' ? payload.item : null
  if (item?.type === 'UserMessage') return changed(was, titled(textOf(item)))
  if (item?.type === 'AgentMessage') return changed(was, { doing: doingIn(textOf(item)) })
  const did = item && callIn(item)
  if (!did) return undefined
  const ms = (item.duration?.secs ?? 0) * 1000 + (item.duration?.nanos ?? 0) / 1e6
  const isBad = item.status === 'failed' || (typeof item.exit_code === 'number' && item.exit_code !== 0)
  return { ...was, calls: [...was.calls, { id: `${id}-${item.id}`, tool: did.tool, detail: line(did.detail, 90), agentId: id, startedAt: at - ms, endedAt: at, state: isBad ? 'failed' : 'ok' }] }
}
