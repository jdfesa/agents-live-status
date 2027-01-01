import { expect, test } from 'claude-code/testing'
import { PANEL, shown, spawn, withAgents } from '../test-kit'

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

test('the model and the effort of each step are shown, of the main conversation and of an agent', async ($, on) => {
  withAgents(on, { at: 1000 })
  on('turn.step', async function* (_: unknown, e: any) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [] }
  } as any)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.turn.start({ text: 'Build the castle', turnId: 't1' })
  await spawn($, 'Review the gate', 'general-purpose')
  const step = async (effort: string, agentId?: string) => {
    for await (const _ of ($ as any).turn.step({ turnId: 't1', index: 0, model: 'claude-opus-5-6', effort, messageCount: 1, ...(agentId && { agentId }) }));
  }
  await step('xhigh')
  await step('low', 'a1')
  for (const surface of ['terminal', 'desktop']) {
    const tree = await shown($, surface)
    expect(tree).toContain('Opus 5.6 · xhigh')
    expect(tree).toContain('Haiku 5.5 · low')
  }
})
