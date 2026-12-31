import { expect, test } from 'claude-code/testing'
import { PANEL, withAgents } from '../test-kit'

test('a helper that reports back is no new task: the words of the last one stay', async ($, on) => {
  withAgents(on, { at: Date.parse('2026-01-01T00:00:00Z') })
  await $.turn.start({ text: 'Build the castle', turnId: 't1' })
  await $.turn.start({ text: '<agent-message from="a1">The gate stands.</agent-message>', turnId: 't2' })
  const ui = await $.ui.mount({ ...PANEL, surface: 'terminal' })
  const drawn = JSON.stringify(await ui.drawn())
  expect(drawn).toContain('Build the castle')
  expect(drawn).not.toContain('agent-message')
  await ui.unmount()
})
