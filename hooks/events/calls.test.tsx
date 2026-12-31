// The tool calls, and the wait for an approval.
import { expect, test } from 'claude-code/testing'
import { engine, shown, spawn, withAgents } from '../test-kit'

// A drawing waits for calls in flight, so the events are raised one by one with none open.
test('the approval state ends as soon as the call may run', async ($, on) => {
  engine(on)
  const raise = $ as any
  on('classic.PermissionRequest', () => ({}))
  on('tool.run', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await raise.turn.start({ text: 'Go', turnId: 't1' })
  await raise.classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' } })
  expect(await shown($, 'desktop')).toContain('Approval needed')

  await raise.tool.run({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' })
  const after = await shown($, 'desktop')
  expect(after).not.toContain('Approval needed')
  expect(after).toContain('Waiting for the model')
})

test('only the agent that asks is shown waiting for approval', async ($, on) => {
  withAgents(on, { at: 1000 })
  on('classic.PermissionRequest', () => ({}))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'One', 'Explore')
  await spawn($, 'Two', 'Explore')
  await ($ as any).classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' }, agent_id: 'a2' })
  const tree = await shown($, 'desktop')
  expect(tree.split('Needs your approval').length - 1).toBe(2) // its drawing and its alt text
  expect(tree).toContain('Researcher 2: Needs your approval. Two')
  expect(tree).toContain('1 at work · 1 waiting')
})
