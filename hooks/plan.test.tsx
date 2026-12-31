import { expect, test } from 'claude-code/testing'
import { PANEL, shown, withAgents } from './test-kit'

test('a step to come moves into hand, is ticked off with its time, and goes with the next task', async ($, on) => {
  const clock = { at: 1000 }
  withAgents(on, clock)
  on('tool.call', () => ({ result: {} }))
  const raise = $ as any
  const plan = (input: object) => $.tool.call({ tool: 'mcp__ccd_turn__update_plan', ...input } as any)
  const has = async (...wanted: string[]) => {
    for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) for (const x of wanted) expect(await shown($, surface)).toContain(x)
  }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await raise.turn.start({ text: 'Los', turnId: 't1' })
  await plan({ items: ['Lesen', 'Bauen', 'Testen'].map((content, i) => ({ content, status: i ? 'pending' : 'in_progress' })) })
  await has('1 aktiv · 2 offen')
  clock.at = 31_000
  await plan({ advance: true })
  await has('1 aktiv · 1 fertig · 1 offen', '30 s', 'Projektleiter', 'Bauen')

  // Left unfinished: what was in hand is open again.
  await raise.turn.complete({ turnId: 't1', reason: 'aborted', answer: '' })
  await has('1 fertig · 2 offen')
  await raise.prompt.submit({ text: 'Weiter', wait: false, origin: { kind: 'composer' } })
  await raise.turn.start({ text: 'Weiter', turnId: 't2' })
  await has('1 aktiv · 1 offen')
  expect(await shown($, 'desktop')).not.toContain('Lesen')
  // The app counts its steps from the first, listed or not.
  await plan({ done: [2], start: 3 })
  await has('1 aktiv · 1 fertig')
  expect(await shown($, 'desktop')).toContain('Bauen')
})

test('from three on, the steps that are done are counted in one line, and a click lists them', async ($, on) => {
  const clock = { at: 1000 }
  withAgents(on, clock)
  on('tool.call', () => ({ result: {} }))
  const plan = (input: object) => $.tool.call({ tool: 'mcp__ccd_turn__update_plan', ...input } as any)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await ($ as any).turn.start({ text: 'Los', turnId: 't1' })
  await plan({ items: ['Eins', 'Zwei', 'Drei', 'Vier', 'Acht'].map((content, i) => ({ content, status: i < 2 ? 'completed' : i === 2 ? 'in_progress' : 'pending' })) })
  expect(await shown($, 'desktop')).toContain('Eins: fertig')
  await plan({ advance: true })

  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  const drawn = async () => JSON.stringify(await ui.drawn())
  expect(await drawn()).toContain('3 Schritte geschafft')
  expect(await drawn()).not.toContain('Eins')
  expect(await drawn()).toContain('60 %')
  expect(await drawn()).toContain('Acht: offen')
  await ui.press({ key: 'work' })
  expect(await drawn()).toContain('Eins: fertig')
  await ui.press({ key: 'look-chef' })
  expect(await drawn()).toContain('Los. ')
  await ui.unmount()
})
