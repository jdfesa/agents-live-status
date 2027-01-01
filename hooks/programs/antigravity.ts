// Antigravity: what the transcript its command line keeps of a conversation says. A step of the model names the tools it
// asks for, the steps after it are their results in the same order, and one that asks for none is the answer.
// What it did, in the words of Claude's own tools. A tool that is not here goes by its own name.
import type { Call } from '../../types'
import { fileName } from '../words'
import { begun, changed, doingIn, finished, line } from './told'
import type { Reader } from './told'

const TOOLS: Record<string, string> = {
  run_command: 'Bash', read_file: 'Read', view_file: 'Read', edit_file: 'Edit', write_to_file: 'Write', replace_file_content: 'Edit',
  grep_search: 'Grep', code_search: 'Grep', find_by_name: 'Glob', list_dir: 'Glob', search_web: 'WebSearch', read_url_content: 'WebFetch',
}

// The text of an argument is JSON once more, within quotes of its own.
const plain = (x: unknown): string => {
  const said = String(x ?? '')
  try {
    return said.startsWith('"') ? String(JSON.parse(said)) : said
  } catch {
    return said
  }
}
const detailOf = (args: any): string => {
  const path = plain(args?.Path ?? args?.AbsolutePath ?? args?.TargetFile)
  return path ? fileName(path) : plain(args?.CommandLine ?? args?.Query ?? args?.Url ?? args?.toolSummary)
}

// The effort stands at the end of the model's name.
const modelIn = (said: string): { model: string; effort?: string } => {
  const [, model, effort] = /^(.+?)(?:-tiered)?-(low|medium|high|xhigh|max)$/.exec(said) ?? []
  return model && effort ? { model, effort } : { model: said }
}

export const readAntigravity: Reader = (was, record, at, id) => {
  const said = String(record.content ?? '')
  if (record.type === 'USER_INPUT') return begun(was, 'antigravity', id, at, /<USER_REQUEST>\n?([\s\S]*?)\n?<\/USER_REQUEST>/.exec(said)?.[1] ?? said)
  // One that another conversation started has its task from there.
  if (record.type === 'SYSTEM_MESSAGE' && !was) {
    const task = / sender=\S+ .*?content=([\s\S]*?)(?:\n<\/SYSTEM_MESSAGE>|$)/.exec(said)?.[1]
    return task ? begun(was, 'antigravity', id, at, task) : undefined
  }
  if (!was) return undefined
  if (record.type === 'ERROR_MESSAGE') return changed(was, { state: 'failed', endedAt: at, report: line(record.error ?? said, 160) })
  if (record.type === 'GENERIC') {
    const isBad = record.status === 'ERROR' || record.status === 'CANCELED' || (typeof record.exit_code === 'number' && record.exit_code !== 0)
    return { ...was, calls: was.calls.map(c => (c.id === `${id}-${record.step_index}` ? { ...c, state: isBad ? 'failed' : 'ok', endedAt: at } : c)) }
  }
  if (record.type !== 'PLANNER_RESPONSE') return undefined
  const runs = record.model ? modelIn(line(record.model, 60)) : {}
  const asked: any[] = Array.isArray(record.tool_calls) ? record.tool_calls : []
  if (!asked.length) return finished(changed(was, runs), at, said)
  // After an error of the model's it may have tried again, and be at work once more.
  const { endedAt: _ended, report: _report, ...agent } = was.agent
  return {
    agent: { ...agent, ...runs, state: 'running', doing: doingIn(said || plain(asked.at(-1)?.args?.toolSummary)) || agent.doing },
    calls: [...was.calls, ...asked.map((x, i): Call => ({
      id: `${id}-${record.step_index + 1 + i}`, tool: TOOLS[x?.name] ?? String(x?.name), detail: line(detailOf(x?.args), 90), agentId: id, startedAt: at, state: 'running',
    }))],
  }
}
