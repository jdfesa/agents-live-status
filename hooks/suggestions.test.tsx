import { expect, test } from 'claude-code/testing'
import { PANEL, shown, spawn, withAgents } from './test-kit'

test('suggestions can be picked and go to the prompt box, not straight to the model', async ($, on) => {
  const { filled } = withAgents(on, { at: 1000 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Code prüfen', 'general-purpose')
  await ($ as any).turn.complete({
    turnId: 'x',
    agentId: 'a1',
    reason: 'answer',
    answer: 'Alles gut.\n\nVORSCHLAG: Tests für den Login ergänzen.\n- **VORSCHLAG:** Alte Skripte löschen.',
  })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    expect(await shown($, surface)).toContain('Tests für den Login ergänzen.')
    expect(await shown($, surface)).toContain('Tester · Code prüfen')
  }

  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' } as any)
  expect(await ui.find({ key: 'ideas-take' })).toBeUndefined()
  await ui.press({ key: 'pick-a1-1000-1' })
  await ui.press({ key: 'ideas-take' })
  await ui.unmount()
  expect(filled.length).toBe(1)
  expect(filled[0].text).toBe('Bitte setze diesen Vorschlag um: Alte Skripte löschen.')
  const after = await shown($, 'desktop')
  expect(after).toContain('Tests für den Login ergänzen.')
  expect(after).not.toContain('Alte Skripte löschen.')
})
