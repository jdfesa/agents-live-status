import { expect, test } from 'claude-code/testing'
import { CARDS, moved, orderIn } from './order'
import { PANEL, engine } from './test-kit'

test('two arrows on each card move it up and down, and the order is kept', async ($, on) => {
  const clock = { at: 1000 }
  const store: Record<string, unknown> = {}
  engine(on, undefined, [{ kind: 'five_hour', percentUsed: 38, resetsAt: new Date(9e6).toISOString() }], clock, store)
  on('session.cwd', () => ({ value: 'D:/game' }))
  on('session.info', () => ({ value: { platform: 'windows' } }) as any)
  on('env.get', () => ({ value: 'Windows_NT' }))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', () => ({ value: { mtimeMs: 7 } }) as any)
  on('fs.read', () => ({ value: JSON.stringify({ goal: 'A game', phases: [{ name: 'Walking', state: 'done' }, { name: 'Horse', state: 'open' }] }) }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: 'C:/mod' } }))
  on('process.spawn', async function* () {
    yield { stream: 'stdout', text: 'PICTURE\tD:/a.png\t2\t1920\t1080\t/9j/AAAA\nLIST\tD:/a.png|2\n' }
    return { value: { code: 0, signal: null } }
  } as any)
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: 'D:/game', surface: 'desktop', isInteractive: true })
  // The picture comes from a program of its own, a moment after the start.
  await $.tool.call({ tool: 'Bash', command: 'ls' })

  const ui = await ($ as any).ui.mount({ ...PANEL, props: { ...PANEL.props, scroll: { offset: 0, bodyRows: 60 } }, surface: 'desktop' })
  const order = async (): Promise<string[]> => [...JSON.stringify(await ui.drawn()).matchAll(/"card-(\w+)"/g)].map(m => m[1]!)
  expect(await order()).toEqual(['limits', 'agents', 'photo', 'way'])

  // The first card cannot go up, the last one not down.
  const arrows = async (): Promise<string[]> => [...JSON.stringify(await ui.drawn()).matchAll(/"((?:up|down)-\w+)"/g)].map(m => m[1]!)
  expect(await arrows()).toEqual(['down-limits', 'up-agents', 'down-agents', 'up-photo', 'down-photo', 'up-way'])
  expect(JSON.stringify(await ui.drawn())).toContain('Project picture: move up')

  await ui.press({ key: 'up-photo' })
  expect(await order()).toEqual(['limits', 'photo', 'agents', 'way'])
  await ui.press({ key: 'up-photo' })
  expect(await order()).toEqual(['photo', 'limits', 'agents', 'way'])
  expect(await arrows()).toEqual(['down-photo', 'up-limits', 'down-limits', 'up-agents', 'down-agents', 'up-way'])
  // The cards that do not show at the moment keep their place among the others.
  expect(store.order).toEqual(['photo', 'limits', 'ask', 'agents', 'codex', 'hermes', 'antigravity', 'ideas', 'way', 'quotas'])
  await ui.press({ key: 'down-limits' })
  expect(await order()).toEqual(['photo', 'agents', 'limits', 'way'])
  await ui.unmount()

  const said = async (args: string): Promise<string> => (await ($ as any).command.run({ command: 'live-status', args })).text
  expect(await said('reset')).toContain('first order')
  expect(store.order).toBe(undefined)
  const again = await ($ as any).ui.mount({ ...PANEL, props: { ...PANEL.props, scroll: { offset: 0, bodyRows: 60 } }, surface: 'desktop' })
  expect([...JSON.stringify(await again.drawn()).matchAll(/"card-(\w+)"/g)].map(m => m[1])).toEqual(['limits', 'agents', 'photo', 'way'])
  await again.unmount()
})

test('a stored order is made whole, and hidden cards stay with their neighbours', () => {
  expect(orderIn(undefined)).toEqual(CARDS)
  expect(orderIn(['way', 'fremd', 'way', 'limits'])).toEqual(['way', 'limits', 'ask', 'agents', 'codex', 'hermes', 'antigravity', 'ideas', 'photo', 'quotas'])
  expect(moved(CARDS, ['limits', 'agents', 'way'], 'way', 0)).toEqual(['way', 'limits', 'ask', 'agents', 'codex', 'hermes', 'antigravity', 'ideas', 'photo', 'quotas'])
  expect(moved(CARDS, ['limits', 'agents', 'way'], 'limits', 9)).toEqual(['ask', 'agents', 'codex', 'hermes', 'antigravity', 'ideas', 'photo', 'way', 'limits', 'quotas'])
  expect(moved(CARDS, ['limits', 'agents', 'way'], 'agents', 1)).toBe(CARDS)
})
