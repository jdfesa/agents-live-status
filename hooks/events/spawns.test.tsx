// Claude's own agents, from being sent off to their report.
import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown, spawn, withAgents } from '../test-kit'

test('an agent is shown while it works, celebrates, and is ticked off', async ($, on) => {
  const clock = { at: 1000 }
  const { spawned, store } = withAgents(on, clock)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) expect(await shown($, surface)).toContain('niemand aktiv')

  await spawn($, 'Preise recherchieren', 'Explore')
  expect(spawned[0]).toContain('VORSCHLAG:')
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    const tree = await shown($, surface)
    expect(tree).toContain('Preise recherchieren')
    expect(tree).toContain('Rechercheur')
    expect(tree).toContain('Legt gerade los')
    expect(tree).toContain('Restzeit noch offen')
  }

  clock.at = 61_000
  await ($ as any).turn.complete({ turnId: 'x', agentId: 'a1', reason: 'answer', answer: 'Fertig.' })
  expect(await shown($, 'desktop')).toContain('erledigt')
  expect(Object.keys(store).sort()).toEqual(['durations', 'language'])
  expect(store.durations).toEqual({ Explore: [60_000] })

  // Once it has celebrated it is ticked off. A turn that starts by itself changes nothing, the person's message begins anew.
  clock.at = 80_000
  const listed = async (isListed: boolean) => {
    for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
      const tree = await shown($, surface)
      expect(tree.includes('Preise recherchieren')).toBe(isListed)
      expect(tree.includes('1 fertig')).toBe(isListed)
    }
  }
  const say = async (kind: string, turnId: string) => {
    await ($ as any).prompt.submit({ text: 'Weiter', wait: false, origin: { kind } })
    await ($ as any).turn.start({ text: 'Weiter', turnId })
    await listed(kind === 'task-notification')
    await ($ as any).turn.complete({ turnId, reason: 'answer', answer: '' })
  }
  await say('task-notification', 't2')
  await say('composer', 't3')

  // The next of its type is estimated from the last.
  await spawn($, 'Noch eine Suche', 'Explore')
  expect(await shown($, 'desktop')).toContain('noch ≈ 60 s')
  expect(await shown($, 'desktop')).toContain('1 aktiv')
})

test("a workflow's agent keeps its task word for word", async ($, on) => {
  const { spawned } = withAgents(on, { at: 1000 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Schritt', 'general-purpose', { workflow: { runId: 'wf_1', agentIndex: 1 } })
  expect(spawned[0]).toBe('Aufgabe')
})

test('a report handed in with a tool counts, not the aside the agent ends on', async ($, on) => {
  withAgents(on, { at: 1000 })
  on('tool.call', () => ({ result: {} }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await spawn($, 'Layout beschreiben', 'general-purpose')
  await $.tool.call({ tool: 'SubagentHandback', agentId: 'a1', message: 'Drei Bereiche gefunden.\n\nVerbesserungsvorschlag: Knopf neben den Text setzen.' } as any)
  await ($ as any).turn.complete({ turnId: 'x', agentId: 'a1', reason: 'answer', answer: 'STATUS: 100 % | fertig' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    const tree = await shown($, surface)
    expect(tree).toContain('Drei Bereiche gefunden.')
    expect(tree).toContain('Knopf neben den Text setzen.')
  }
})

test('an agent that ended unheard while the plugin reloaded is not shown at work for ever', async ($, on) => {
  const clock = { at: 1000 }
  withAgents(on, clock)
  let listed: { id: string; status: string }[] = []
  on('agent.list', () => ({ value: listed }) as any)
  const start = { cwd: '/', surface: 'desktop', isInteractive: true } as const
  await $.session.start(start)
  await ($ as any).turn.start({ text: 'Los', turnId: 't1' })
  const ids: string[] = []
  for (const name of ['Alpha suchen', 'Beta suchen', 'Gamma suchen', 'Delta suchen']) ids.push((await spawn($, name, 'Explore')).agentId)
  expect(new Set(ids).size).toBe(4)
  expect(await shown($, 'desktop')).toContain('5 aktiv')

  // One goes on, one is through, one failed, and one the session no longer knows.
  listed = [{ id: ids[0]!, status: 'running' }, { id: ids[1]!, status: 'completed' }, { id: ids[2]!, status: 'failed' }]
  clock.at = 60_000
  await $.session.start(start)
  const tree = await shown($, 'desktop')
  expect(tree).toContain('2 aktiv')
  expect(tree).toContain('Alpha suchen')
  expect(tree).toMatch(/Beta suchen: fertig/)
  expect(tree).toMatch(/Gamma suchen: fehler/)
  expect(tree).not.toContain('Delta suchen')

  // One that waits is still in the middle of its turn.
  listed = [{ id: ids[0]!, status: 'waiting' }]
  await ($ as any).turn.start({ text: 'Weiter', turnId: 't2' })
  expect(await shown($, 'desktop')).toContain('Alpha suchen')
})

for (const [platform, narrow, wide] of [['macos', 403, 1078], ['windows', 357, 924]] as const)
  test(`the cards are as wide as the pane of the app (${platform})`, async ($, on) => {
    engine(on)
    on('session.info', () => ({ value: { platform } }) as any)
    await $.session.start({ cwd: '/game', surface: 'desktop', isInteractive: true })
    // 45 columns, and a wide pane of 120: it is filled as well.
    const tree = await shown($, 'desktop')
    expect(tree).toContain(`"width":${narrow}`)
    // On Windows the cards stand in the middle, so that both margins are the same.
    expect(tree.includes('"alignItems":"center","marginLeft":-')).toBe(platform === 'windows')
    const ui = await ($ as any).ui.mount({ ...PANEL, props: { ...PANEL.props, bodyColumns: 120 }, surface: 'desktop' })
    expect(JSON.stringify(await ui.drawn())).toContain(`"width":${wide}`)
    await ui.unmount()
  })

test('of an agent in a worktree of its own the panel names it, of one in the project it does not', async ($, on) => {
  const clock = { at: 1000 }
  withAgents(on, clock)
  on('session.cwd', () => ({ value: '/game' }))
  on('agent.list', () => ({ value: [{ id: 'a1', cwd: '/game' }, { id: 'a2', cwd: '/game/.claude/worktrees/login-form' }] }) as any)
  await $.session.start({ cwd: '/game', surface: 'desktop', isInteractive: true })
  await spawn($, 'Preise recherchieren', 'Explore')
  for (const surface of ['desktop', 'terminal']) expect(await shown($, surface)).not.toContain('worktree')
  await spawn($, 'Formular bauen', 'general-purpose')
  for (const surface of ['desktop', 'terminal']) expect(await shown($, surface)).toContain('Formular bauen · worktree login-form')
})
