import { expect, test } from 'claude-code/testing'
import { PANEL, shown, spawn, withAgents } from './test-kit'

test('suggestions can be picked and go to the prompt box, not straight to the model', async ($, on) => {
  const { filled } = withAgents(on, { at: 1000 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Review code', 'general-purpose')
  await ($ as any).turn.complete({
    turnId: 'x',
    agentId: 'a1',
    reason: 'answer',
    answer: 'All good.\n\nSUGGESTION: Add tests for the login.\n- **SUGGESTION:** Delete old scripts.',
  })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    expect(await shown($, surface)).toContain('Add tests for the login.')
    expect(await shown($, surface)).toContain('Tester · Review code')
  }

  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' } as any)
  expect(await ui.find({ key: 'ideas-take' })).toBeUndefined()
  await ui.press({ key: 'pick-a1-1000-1' })
  await ui.press({ key: 'ideas-take' })
  await ui.unmount()
  expect(filled.length).toBe(1)
  expect(filled[0].text).toBe('Please carry out this suggestion: Delete old scripts.')
  const after = await shown($, 'desktop')
  expect(after).toContain('Add tests for the login.')
  expect(after).not.toContain('Delete old scripts.')
})
