import { expect, test } from 'claude-code/testing'
import type { Others, Status } from '../../types'
import { agentRows } from '../agents/rows'
import { heard } from './follow'
import { rowSvg } from '../panel/pieces'

test('an Antigravity conversation is an agent, its tools are calls, and the answer without a tool ends it', () => {
  const at = Date.parse('2026-01-01T00:00:00Z')
  const said = (step_index: number, second: number, type: string, more: object) =>
    `antigravity\ts1\tmaps\t${JSON.stringify({ step_index, source: 'MODEL', type, status: 'DONE', created_at: new Date(at + second * 1000).toISOString(), ...more })}`
  const all = (lines: string[], known = { agents: [], calls: [] } as Others) => lines.reduce((k, l) => heard(k, l, at), known)
  const working = all([
    said(0, 0, 'USER_INPUT', { content: '<USER_REQUEST>\nDraw the map tiles\nAll of them.\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nnoon\n</ADDITIONAL_METADATA>' }),
    said(1, 2, 'PLANNER_RESPONSE', { model: 'gemini-4-carbon-medium', tool_calls: [
      { name: 'read_file', args: { Path: '"/game/src/tiles.ts"' } },
      { name: 'run_command', args: { CommandLine: '"npm test"', toolSummary: '"Runs the tests"' } },
    ] }),
    said(2, 3, 'GENERIC', { content: '' }),
  ])
  expect(working.agents).toMatchObject([{ id: 'antigravity-s1', by: 'antigravity', worktree: 'maps', state: 'running', startedAt: at, model: 'gemini-4-carbon', effort: 'medium', description: 'Draw the map tiles', doing: 'Runs the tests', role: 'graphics' }])
  expect(agentRows({ phase: 'tool' } as Status, [], working.agents, {}, at + 3000)).toMatchObject([{ name: 'Antigravity · Graphic artist', note: 'worktree maps · Draw the map tiles', runs: 'Carbon · medium' }])
  // In a pane of 45 columns too the worktree is there whole.
  expect(rowSvg(304, agentRows({ phase: 'tool' } as Status, [], working.agents, {}, at + 3000)[0]!)).toContain('worktree maps')
  // Everybody at work is listed, however many they are; of those that are through only the newest are kept.
  const many = Array.from({ length: 25 }, (_, i) => said(0, i, 'USER_INPUT', { content: `Task ${i}` }).replace('\ts1\t', `\ts${i}\t`))
  expect(agentRows({ phase: 'tool' } as Status, [], all(many).agents, {}, at).length).toBe(25)
  expect(working.calls.map(c => [c.tool, c.detail, c.state, c.endedAt])).toEqual([['Read', 'src/tiles.ts', 'ok', at + 3000], ['Bash', 'npm test', 'running', undefined]])

  const failed = all([said(3, 9, 'GENERIC', { exit_code: 1 })], working)
  expect(failed.calls[1]).toMatchObject({ state: 'failed', endedAt: at + 9000 })
  const done = all([said(4, 12, 'PLANNER_RESPONSE', { content: 'The tiles are **drawn**.\nBye' })], failed)
  expect(done.agents[0]).toMatchObject({ state: 'done', endedAt: at + 12_000, report: 'The tiles are drawn.' })

  // An error of the model's stops it, unless it tries again.
  const stopped = all([said(4, 12, 'ERROR_MESSAGE', { error: 'Out of quota' })], failed)
  expect(stopped.agents[0]).toMatchObject({ state: 'failed', report: 'Out of quota' })
  const again = all([said(5, 13, 'PLANNER_RESPONSE', { tool_calls: [{ name: 'list_dir', args: {} }] })], stopped).agents[0]!
  expect([again.state, again.endedAt, again.report]).toEqual(['running', undefined, undefined])

  // Gone in the middle of it, no call of it goes on either.
  expect(all(['antigravity\ts1\t\tEND'], working).calls.map(c => c.state)).toEqual(['ok', 'failed'])
  // One that another conversation started: its task is that one's first message, and later ones from there change nothing.
  const sent = (text: string) => ({ content: `Not sent by the user.\n\n<SYSTEM_MESSAGE>\n[Message] timestamp=now sender=s1 priority=HIGH content=${text}\n</SYSTEM_MESSAGE>` })
  const helper = all([said(0, 0, 'SYSTEM_MESSAGE', sent('Paint the sky\nIn blue.')), said(1, 1, 'SYSTEM_MESSAGE', sent('Hurry'))])
  expect(helper.agents).toMatchObject([{ description: 'Paint the sky', task: 'Paint the sky In blue.', state: 'running', startedAt: at }])

  // The next message begins a new task.
  expect(all([said(5, 60, 'USER_INPUT', { content: 'And the roads' })], done)).toMatchObject({ agents: [{ description: 'And the roads', state: 'running', startedAt: at + 60_000, model: 'gemini-4-carbon', effort: 'medium' }], calls: [] })
})
