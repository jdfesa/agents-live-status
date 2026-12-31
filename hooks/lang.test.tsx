import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown, spawn } from './test-kit'

test('in English no German word is left on any surface, and the command changes the language for good', async ($, on) => {
  const H = 3_600_000
  const clock = { at: 1000 }
  const store: Record<string, unknown> = { language: 'en' }
  const reset = (hours: number) => new Date(1000 + hours * H).toISOString()
  engine(
    on,
    undefined,
    [
      { kind: 'five_hour', percentUsed: 80, resetsAt: reset(2.5) },
      { kind: 'seven_day', percentUsed: 10, resetsAt: reset(50) },
      { kind: 'spend_limit', percentUsed: 5, resetsAt: new Date(500).toISOString() },
    ],
    clock,
    store,
  )
  let invalidated = 0
  on('ui.invalidate', () => {
    invalidated += 1
    return { value: undefined }
  })
  on('ui.panes', () => ({ value: [{ id: 'live-status' }] }) as any)
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('env.get', () => ({ value: undefined }))
  on('session.info', () => ({ value: { platform: 'windows' } }) as any)
  on('fs.exists', () => ({ value: false }))
  on('fs.list', () => ({ value: [] }))
  on('process.hookEnv', () => ({ value: {} }))
  on('session.cwd', () => ({ value: 'D:/game' }))
  on('fs.stat', () => ({ value: { mtimeMs: 1 } }) as any)
  on('fs.read', () => ({
    value: JSON.stringify({
      goal: 'A small game',
      phases: [
        { name: 'Walking', state: 'done' },
        { name: 'Sound', state: 'review' },
        { name: 'Horse', state: 'running', hours: [2.5, 4], steps: [{ name: 'Model', done: true }, { name: 'Riding' }] },
        { name: 'Build', state: 'open', hours: [1, 2], steps: [{ name: 'Pack' }] },
      ],
    }),
  }))
  let spawned = 0
  const prompts: string[] = []
  on('agent.spawn', (_: unknown, e: { prompt: string }) => {
    prompts.push(e.prompt)
    return { model: 'claude-haiku-5-5', agentId: `a${++spawned}` }
  })
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))
  on('classic.PermissionRequest', () => ({}))
  const raise = $ as any

  const seen: string[] = []
  const look = async () => {
    for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
      const ui = await raise.ui.mount({ ...PANEL, props: { ...PANEL.props, title: 'Live status' }, surface })
      seen.push(JSON.stringify(await ui.drawn()))
      await ui.unmount()
      const band = await raise.ui.mount({ plugin: 'live-status', component: 'AbovePrompt', requestId: 'band', surface, props: { hasSurvey: false, bodyColumns: 100, view: {} } }).catch(() => undefined)
      if (band) {
        seen.push(JSON.stringify(await band.drawn()))
        await band.unmount()
      }
    }
  }
  await $.session.start({ cwd: 'D:/game', surface: 'desktop', isInteractive: true })
  await look()
  await raise.turn.start({ text: 'Go', turnId: 't1' })
  await $.tool.call({ tool: 'mcp__ccd_turn__update_plan', items: ['One', 'Two', 'Three', 'Four', 'Five'].map((content, i) => ({ content, status: i < 3 ? 'completed' : i === 3 ? 'in_progress' : 'pending' })) } as any)
  await $.tool.call({ tool: 'Read', file_path: 'a.ts' } as any)
  await spawn($, 'Check the login', 'general-purpose', { prompt: 'Task' })
  await spawn($, 'Find prices', 'Explore', { prompt: 'Task' })
  await look()
  await raise.classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' }, agent_id: 'a2' })
  await look()
  await raise.turn.complete({ turnId: 'x', agentId: 'a1', reason: 'answer', answer: 'All good.\n\nSUGGESTION: Add tests.' })
  await raise.turn.complete({ turnId: 'x', agentId: 'a2', reason: 'error', answer: '' })
  const ui = await raise.ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'pick-a1-1000-0' })
  await ui.press({ key: 'look-a1' })
  await ui.press({ key: 'work' })
  await ui.press({ key: 'way' })
  seen.push(JSON.stringify(await ui.drawn()))
  await ui.unmount()
  await look()
  await raise.turn.complete({ turnId: 't1', reason: 'answer', answer: '' })
  await look()

  const all = seen.join('\n').replaceAll('"title":"Live-Status"', '')
  const german = /[äöüÄÖÜß]|\b(?:und|der|die|das|noch|nicht|kein|keine|wartet|warten|fertig|offen|weitere|alle|alles|weniger|geschafft|Schritte?|Stunden|Std|Min|Woche|Ausgaben|Agenten|Fahrplan|Nutzungslimit|Liest|Befehl|Arbeitet|Bereit|Restzeit|Ergebnis|Aufrufe|Vorschlag|Auftrag|Gewählt|von|bis|neu|Bild|Projektleiter|Rechercheur|abnehmen|Ende)\b/
  expect(german.exec(all)?.[0]).toBeUndefined()
  for (const x of ['Usage limits', 'Week', '80%', 'resets in 2 h 30 min', '5 hours: full in ≈ 38 min at this pace', 'Agents', 'Project lead', 'Researcher', 'Needs your approval', 'show all ›', '3 steps done', 'Chosen', 'Sound waits for you', 'Approve', 'Roadmap', '2.5–4 h', '1 phase done', 'View conversation', 'Last task finished'])
    expect(all).toContain(x)
  expect(prompts[0]).toContain('SUGGESTION: <one self-contained sentence in English')

  const command = async (args: string): Promise<string> => (await raise.command.run({ command: 'live-status', args, origin: { kind: 'composer' } })).text
  const before = invalidated
  expect(await command('klingon')).toContain('Unknown language')
  expect(await command('de')).toContain('spricht Deutsch')
  expect(store.language).toBe('de')
  expect(invalidated).toBeGreaterThan(before)
  expect(await shown($, 'desktop')).toContain('Nutzungslimit')
  expect(await command('English')).toContain('speaks English')
  expect(await shown($, 'desktop')).toContain('Usage limits')
})
