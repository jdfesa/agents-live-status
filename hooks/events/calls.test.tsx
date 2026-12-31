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
  await raise.turn.start({ text: 'Los', turnId: 't1' })
  await raise.classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' } })
  expect(await shown($, 'desktop')).toContain('Freigabe nötig')

  await raise.tool.run({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' })
  const after = await shown($, 'desktop')
  expect(after).not.toContain('Freigabe nötig')
  expect(after).toContain('Wartet auf das Modell')
})

test('only the agent that asks is shown waiting for approval', async ($, on) => {
  withAgents(on, { at: 1000 })
  on('classic.PermissionRequest', () => ({}))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Eins', 'Explore')
  await spawn($, 'Zwei', 'Explore')
  await ($ as any).classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' }, agent_id: 'a2' })
  const tree = await shown($, 'desktop')
  expect(tree.split('Braucht deine Freigabe').length - 1).toBe(2) // its drawing and its alt text
  expect(tree).toContain('Rechercheur 2: Braucht deine Freigabe. Zwei')
  expect(tree).toContain('1 aktiv · 1 wartet')
})
