import { expect, test } from 'claude-code/testing'
import type { Others } from '../types'
import { heard } from './codex'
import { setLanguage } from './lang'

setLanguage('de')

test('a Codex session is an agent from its first record to its last, and what is no record changes nothing', () => {
  const at = Date.parse('2026-01-01T00:00:00Z')
  const said = (second: number, type: string, payload: object) =>
    `CODEX\ts1\tlogin-form\t${JSON.stringify({ timestamp: new Date(at + second * 1000).toISOString(), type, payload })}`
  const item = (second: number, it: object) => said(second, 'event_msg', { type: 'item_completed', item: it })
  const all = (lines: string[], known = { agents: [], calls: [] } as Others) => lines.reduce((k, l) => heard(k, l, at), known)
  const working = all([
    said(0, 'event_msg', { type: 'task_started' }),
    said(0, 'turn_context', { model: 'gpt-x' }),
    item(1, { type: 'UserMessage', content: [{ type: 'text', text: '\n# Fix the login bug\nIt fails.' }] }),
    item(2, { type: 'AgentMessage', content: [{ type: 'Text', text: '**Looking** at the form\nmore' }] }),
    item(9, { type: 'CommandExecution', id: 'c1', parsed_cmd: [{ cmd: 'npm test' }], exit_code: 1, duration: { secs: 3, nanos: 0 } }),
  ])
  expect(working.agents.length).toBe(1)
  expect(working.agents[0]).toMatchObject({ by: 'codex', worktree: 'login-form', state: 'läuft', startedAt: at, model: 'gpt-x', description: 'Fix the login bug', doing: 'Looking at the form' })
  expect(working.calls).toEqual([{ id: 'codex-s1-c1', tool: 'Bash', detail: 'npm test', agentId: 'codex-s1', startedAt: at + 6000, endedAt: at + 9000, state: 'fehler' }])

  const done = all([said(20, 'event_msg', { type: 'task_complete', last_agent_message: 'The form in [login.ts](/game/login.ts) is fixed.' })], working)
  expect(done.agents[0]).toMatchObject({ state: 'fertig', endedAt: at + 20_000, report: 'The form in login.ts is fixed.' })
  // The program goes after its work: that is no failure. Gone in the middle of it, it is one.
  expect(all(['ENDE\ts1'], done)).toBe(done)
  expect(all(['ENDE\ts1'], working).agents[0]!.state).toBe('fehler')
  const again = all([said(30, 'event_msg', { type: 'task_started' })], done).agents
  expect(again.map(x => [x.state, x.startedAt, x.endedAt])).toEqual([['läuft', at + 30_000, undefined]])

  for (const odd of ['', 'CODEX', 'CODEX\ts1\t\t{', 'CODEX\ts1\t\tnull', 'CODEX\ts2\t\t{"payload":{"type":"task_complete"}}', 'ENDE\ts2']) expect(all([odd], working)).toEqual(working)
})
