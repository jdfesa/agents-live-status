// The panel as a whole, on every surface.
import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown, spawn, withAgents } from '../test-kit'

test('every surface shows the limits, then the agents, with the steps to come, and no plan, history or tiles', async ($, on) => {
  engine(on)
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls', description: 'Dateien auflisten' })
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: [{ content: 'Erster Schritt', status: 'completed' }, { content: 'Zweiter Schritt', status: 'pending' }] })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    const tree = await shown($, surface)
    expect(tree).not.toContain('Dateien auflisten')
    expect(tree).not.toContain('Verlauf')
    // The arrows name their card as well, after all that stands in it.
    const said = tree.replace(/[^"]*: nach (oben|unten)/g, '')
    const order = ['Nutzungslimit', 'Agenten', 'Erster Schritt', 'Zweiter Schritt'].map(x => said.lastIndexOf(x))
    expect(order.every((x, i) => x > (order[i - 1] ?? -1))).toBe(true)
    for (const gone of ['Kontext', 'Kosten', 'Aufrufe', 'Plan']) expect(tree).not.toContain(gone)
  }
  expect(await shown($, 'desktop')).toContain('<svg')
})

test('hostile text in an agent stays text in the drawing', async ($, on) => {
  withAgents(on, { at: 1000 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'echo "<b>&amp;</b>" \u0007 \u0000 x', 'Explore')
  expect(await shown($, 'desktop')).toContain('&lt;b&gt;')
})

test('a click on a figure shows its task, and a second one hides it', async ($, on) => {
  withAgents(on, { at: 1000 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Code prüfen', 'general-purpose')
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANEL, surface } as any)
    expect(await ui.find({ key: 'view-a1' })).toBeUndefined()
    await ui.press({ key: 'look-a1' })
    expect(JSON.stringify(await ui.drawn())).toContain('Aufgabe')
    expect(await ui.find({ key: 'view-a1' })).toBeDefined()
    await ui.press({ key: 'look-a1' })
    expect(await ui.find({ key: 'view-a1' })).toBeUndefined()
    await ui.unmount()
  }
})

test('the whole panel fits its height: the picture and the road map share what the agents leave', async ($, on) => {
  engine(on, undefined, [
    { kind: 'five_hour', percentUsed: 38, resetsAt: new Date(9e6).toISOString() },
    { kind: 'seven_day', percentUsed: 40, resetsAt: new Date(72 * 36e5).toISOString() },
  ])
  on('session.cwd', () => ({ value: 'D:/Spiel' }))
  on('session.info', () => ({ value: { platform: 'windows' } }) as any)
  on('env.get', () => ({ value: 'Windows_NT' }))
  on('fs.exists', () => ({ value: true }))
  on('fs.stat', () => ({ value: { mtimeMs: 7 } }) as any)
  on('fs.read', () => ({
    value: JSON.stringify({
      ziel: 'Ein kleines Spiel, fertig gepackt für Windows und in einer halben Stunde durchgespielt',
      phasen: [
        { name: 'Laufen', stand: 'fertig' },
        { name: 'Klang', stand: 'abnahme' },
        { name: 'Pferd', stand: 'offen', stunden: [2, 4], schritte: ['Entwurf', 'Modell', 'Gangarten', 'Reiten', 'Rufen', 'Abnahme'].map(name => ({ name })) },
        { name: 'Menüs', stand: 'offen', stunden: [1, 2] },
        { name: 'Leistung', stand: 'offen', stunden: [1, 2] },
        { name: 'Build', stand: 'offen', stunden: [1, 2] },
      ],
    }),
  }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: 'C:/mod' } }))
  // One picture as wide as a screen, one as tall as a phone.
  on('process.spawn', async function* () {
    yield { stream: 'stdout', text: 'BILD\tD:/a.png\t2\t1920\t1080\t/9j/AAAA\nBILD\tD:/b.png\t1\t1000\t3000\tiVBORAAA\nLISTE\tD:/a.png|2\tD:/b.png|1\n' }
    return { value: { code: 0, signal: null } }
  } as any)
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: 'D:/Spiel', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: Array.from({ length: 9 }, (_, i) => ({ content: `Schritt ${i + 1}`, status: 'pending' })) } as any)

  const heightOf = (n: any): number => {
    if (!n || typeof n !== 'object' || n.props?.position === 'absolute') return 0
    if (n.type === 'Svg') return n.props.height
    const parts = (n.children ?? []).map(heightOf).filter((h: number) => h > 0)
    if (n.type === 'Box' && n.props?.flexDirection === 'row') return Math.max(0, ...parts)
    return parts.reduce((a: number, h: number) => a + h, 0) + (n.props?.gap === 'sm' ? 8 * (parts.length - 1) : 0)
  }
  const draw = async (bodyRows: number) => {
    const ui = await ($ as any).ui.mount({ ...PANEL, props: { ...PANEL.props, scroll: { offset: 0, bodyRows } }, surface: 'desktop' })
    const tree = await ui.drawn()
    await ui.unmount()
    const text = JSON.stringify(tree)
    const photo = /width=\\"(\d+)\\" height=\\"(\d+)\\" preserveAspectRatio/.exec(text)
    return { text, height: heightOf(tree), photo: Number(photo?.[2]) }
  }

  // Room enough: the picture is whole, and each step of the next stretch has its line.
  const tall = await draw(80)
  // 357 pixels wide, 16:9.
  expect(tall.photo).toBe(201)
  expect(tall.text).toContain('data:image/jpeg;base64,/9j/AAAA')
  expect(tall.text).toContain('>Gangarten<')
  expect(tall.text).toContain('Schritt 9')
  // It is never drawn as an Image, which is as high as whole rows of text.
  expect(tall.text).not.toContain('"type":"Image"')
  // What waits for the person stands above the agents.
  expect(tall.text).toContain('Klang wartet auf dich')
  expect(tall.text.indexOf('Klang wartet auf dich')).toBeLessThan(tall.text.indexOf('Agenten: 9 offen'))

  // Less of it: the panel still fits, down to a small window.
  for (const rows of [60, 56, 52, 48, 44, 40]) {
    const { height, photo, text } = await draw(rows)
    expect(height).toBeLessThan(rows * 18 + 1)
    // Never less than three fifths of its height.
    expect(photo).toBeGreaterThanOrEqual(120)
    for (const x of ['Pferd', 'Build', 'Schritt 1']) expect(text).toContain(x)
  }
  expect((await draw(40)).text).toContain('weitere offen')
  // Where the surface does not say how high it is, nothing is left out.
  expect((await draw(0)).height).toBe(tall.height)

  // A tall picture is cut to 16:10.
  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'photo-older' })
  await ui.unmount()
  const older = await draw(90)
  expect(older.photo).toBe(223)
  expect(older.text).toContain('data:image/png;base64,iVBORAAA')
})
