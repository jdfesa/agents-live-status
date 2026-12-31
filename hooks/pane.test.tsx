// When the panel opens, and when it waits.
import { expect, test } from 'claude-code/testing'
import { engine, shown } from './test-kit'

test('the panel opens by itself once a window is there, and stays closed once the person closed it', async ($, on) => {
  let hasWindow = false
  let opened = 0
  const panes: { id: string }[] = []
  engine(on, () => {
    if (!hasWindow) throw new Error('no surface is attached')
    opened++
    panes.push({ id: 'live-status' })
    return { value: { isPlaced: true } }
  }, undefined, undefined, undefined, panes)
  let waits = 0
  on('clock.after', () => {
    waits++
    return { value: undefined }
  })
  on('command.run', () => ({ text: 'Reloaded' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(opened).toBe(0)

  hasWindow = true
  await ($ as any).turn.start({ text: 'Los', turnId: 't1' })
  await ($ as any).turn.start({ text: 'Weiter', turnId: 't2' })
  await shown($, 'desktop')
  expect(opened).toBe(1)

  panes.length = 0
  await ($ as any).turn.start({ text: 'Noch mal', turnId: 't3' })
  expect(opened).toBe(1)

  // Reloading the plugins brings it back, even where this one is unchanged and keeps running.
  expect((await ($ as any).command.run({ command: 'reload-plugins', args: '' })).text).toBe('Reloaded')
  expect(waits).toBe(1)
  await ($ as any).turn.start({ text: 'Und weiter', turnId: 't4' })
  expect(opened).toBe(2)
})

test('a fresh load leaves a panel alone that is still open', async ($, on) => {
  let opened = 0
  engine(on, () => {
    opened++
    return { value: { isPlaced: true } }
  }, undefined, undefined, undefined, [{ id: 'live-status' }])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await ($ as any).turn.start({ text: 'Los', turnId: 't1' })
  expect(opened).toBe(0)
})

test('a panel that waits undrawn in a narrow terminal is shown by the command, not hidden', async ($, on) => {
  let opened = 0
  let closed = 0
  const pane = { id: 'live-status', isPlaced: false }
  engine(on, () => {
    opened++
    pane.isPlaced = true
    return { value: { isPlaced: true } }
  }, undefined, undefined, undefined, [pane])
  on('ui.close', () => {
    closed++
    return { value: undefined } as any
  })
  const command = () => ($ as any).command.run({ command: 'live-status', args: '' })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await command()
  expect([opened, closed]).toEqual([1, 0])
  await command()
  expect([opened, closed]).toEqual([1, 1])
})

test('a panel that waits undrawn opens with the first message of the person, where it has room beside the conversation', async ($, on) => {
  let opened = 0
  const pane = { id: 'live-status', isPlaced: false }
  engine(on, () => {
    opened++
    pane.isPlaced = true
    return { value: { isPlaced: true } }
  }, undefined, undefined, undefined, [pane])
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const says = async (columns: number, kind: string) => {
    const band = await ($ as any).ui.mount({ plugin: 'live-status', component: 'AbovePrompt', requestId: 'band', surface: 'terminal', viewport: { columns, rows: 60, isFullscreen: true }, props: { hasSurvey: false, bodyColumns: columns - 5, view: {} } }).catch(() => undefined)
    await ($ as any).prompt.submit({ text: 'Los', wait: false, origin: { kind } })
    await band?.unmount()
    return opened
  }
  expect(await says(100, 'composer')).toBe(0)
  expect(await says(139, 'task-notification')).toBe(0)
  expect(await says(139, 'composer')).toBe(1)
  expect(await says(139, 'composer')).toBe(1)
})
