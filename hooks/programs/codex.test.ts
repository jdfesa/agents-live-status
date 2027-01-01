import { expect, test } from 'claude-code/testing'
import type { Others } from '../../types'
import { heard } from './follow'

test('a Codex session is an agent from its first record to its last, and what is no record changes nothing', () => {
  const at = Date.parse('2026-01-01T00:00:00Z')
  const said = (second: number, type: string, payload: object) =>
    `codex\ts1\tlogin-form\t${JSON.stringify({ timestamp: new Date(at + second * 1000).toISOString(), type, payload })}`
  const item = (second: number, it: object) => said(second, 'event_msg', { type: 'item_completed', item: it })
  const all = (lines: string[], known = { agents: [], calls: [] } as Others) => lines.reduce((k, l) => heard(k, l, at), known)
  const working = all([
    said(0, 'event_msg', { type: 'task_started' }),
    said(0, 'turn_context', { model: 'gpt-x', effort: 'xhigh' }),
    item(1, { type: 'UserMessage', content: [{ type: 'text', text: '\n# Fix the login bug\nIt fails.' }] }),
    item(2, { type: 'AgentMessage', content: [{ type: 'Text', text: '**Looking** at the form\nmore' }] }),
    item(9, { type: 'CommandExecution', id: 'c1', parsed_cmd: [{ cmd: 'npm test' }], exit_code: 1, duration: { secs: 3, nanos: 0 } }),
  ])
  expect(working.agents.length).toBe(1)
  expect(working.agents[0]).toMatchObject({ by: 'codex', worktree: 'login-form', state: 'running', startedAt: at, model: 'gpt-x', effort: 'xhigh', description: 'Fix the login bug', doing: 'Looking at the form' })
  expect(working.calls).toEqual([{ id: 'codex-s1-c1', tool: 'Bash', detail: 'npm test', agentId: 'codex-s1', startedAt: at + 6000, endedAt: at + 9000, state: 'failed' }])

  const done = all([said(20, 'event_msg', { type: 'task_complete', last_agent_message: 'The form in [login.ts](/game/login.ts) is fixed.' })], working)
  expect(done.agents[0]).toMatchObject({ state: 'done', endedAt: at + 20_000, report: 'The form in login.ts is fixed.' })
  // The program goes after its work: that is no failure. Gone in the middle of it, it is one.
  expect(all(['codex\ts1\t\tEND'], done)).toBe(done)
  expect(all(['codex\ts1\t\tEND'], working).agents[0]!.state).toBe('failed')
  const again = all([said(30, 'event_msg', { type: 'task_started' })], done).agents
  expect(again.map(x => [x.state, x.startedAt, x.endedAt])).toEqual([['running', at + 30_000, undefined]])

  for (const odd of ['', 'codex', 'codex\ts1\t\t{', 'codex\ts1\t\tnull', 'codex\ts2\t\t{"payload":{"type":"task_complete"}}', 'codex\ts2\t\tEND', 'other\ts1\t\t{}']) expect(all([odd], working)).toEqual(working)
})
