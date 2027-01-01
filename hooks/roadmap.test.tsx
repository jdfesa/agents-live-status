// Tests how the roadmap is read and shown in the panel.
import { expect, test } from 'claude-code/testing'
import { percentOf } from './roadmap'
import { PANEL, engine, shown } from './test-kit'

test('the roadmap reaches 100 percent once the last phase is done', () => {
  const phase = { name: 'Build', steps: [{ name: 'Package', isDone: true }] }
  expect(percentOf({ goal: '', stretches: [{ ...phase, state: 'running' }] })).toBe(99)
  expect(percentOf({ goal: '', stretches: [{ ...phase, state: 'done' }] })).toBe(100)
})

test('the road map shows what is left of the whole project, and follows its file', async ($, on) => {
  engine(on)
  on('session.cwd', () => ({ value: 'D:/game' }))
  let at = 1
  let isReady = false
  let filled = ''
  on('prompt.read', () => ({ value: { text: '' } }) as any)
  on('prompt.fill', (_: unknown, e: any) => {
    filled = e.text
    return { isFilled: true } as any
  })
  on('fs.stat', () => ({ value: { mtimeMs: at } }) as any)
  on('fs.read', () => ({
    value: JSON.stringify({
      goal: 'A small game',
      phases: [
        { name: 'Walking', state: 'done' },
        { name: 'Sound', state: 'review', hours: [5, 5] },
        { name: 'Horse', state: 'running', hours: [2, 4], steps: [{ name: 'Model', done: isReady }, { name: 'Riding' }] },
        { name: 'Build', state: 'open', hours: [1, 2] },
      ],
    }),
  }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: 'D:/game', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  for (const surface of ['desktop', 'terminal']) {
    const tree = await shown($, surface)
    for (const x of ['Roadmap', 'A small game', 'waits for you', 'Riding', '3–6 h', 'Sound: approve']) expect(tree).toContain(x)
  }

  // One of four is done, and none of the two steps of the one under way.
  expect(await shown($, 'desktop')).toContain('25%')
  expect(await shown($, 'desktop')).not.toContain('Walking')
  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'way' })
  expect(JSON.stringify(await ui.drawn())).toContain('Walking')
  await ui.press({ key: 'way' })
  await ui.press({ key: 'accept' })
  expect(filled).toBe('Sound is approved. Go on with: Build.')
  await ui.unmount()

  at = 2
  isReady = true
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(await shown($, 'desktop')).toContain('2–4 h')
  expect(await shown($, 'desktop')).toContain('38%')
})
