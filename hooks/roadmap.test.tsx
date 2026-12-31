import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown } from './test-kit'

test('the road map shows what is left of the whole project, and follows its file', async ($, on) => {
  engine(on)
  on('session.cwd', () => ({ value: 'D:/Spiel' }))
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
      ziel: 'Ein kleines Spiel',
      phasen: [
        { name: 'Laufen', stand: 'fertig' },
        { name: 'Klang', stand: 'abnahme', stunden: [5, 5] },
        { name: 'Pferd', stand: 'läuft', stunden: [2, 4], schritte: [{ name: 'Modell', fertig: isReady }, { name: 'Reiten' }] },
        { name: 'Build', stand: 'offen', stunden: [1, 2] },
      ],
    }),
  }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: 'D:/Spiel', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  for (const surface of ['desktop', 'terminal']) {
    const tree = await shown($, surface)
    for (const x of ['Fahrplan', 'Ein kleines Spiel', 'wartet auf dich', 'Reiten', '3–6 Std.', 'Klang: abnehmen']) expect(tree).toContain(x)
  }

  // One of four is done, and none of the two steps of the one under way.
  expect(await shown($, 'desktop')).toContain('25 %')
  expect(await shown($, 'desktop')).not.toContain('Laufen')
  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'way' })
  expect(JSON.stringify(await ui.drawn())).toContain('Laufen')
  await ui.press({ key: 'way' })
  await ui.press({ key: 'accept' })
  expect(filled).toBe('Klang ist abgenommen. Weiter mit: Build.')
  await ui.unmount()

  at = 2
  isReady = true
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(await shown($, 'desktop')).toContain('2–4 Std.')
  expect(await shown($, 'desktop')).toContain('38 %')
})
