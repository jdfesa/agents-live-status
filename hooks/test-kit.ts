// What the tests share: the engine's own answers, a pane to draw in, and a session with agents.
// Not a test itself, so it does not end in `.test`.

// The kit has it, but its types leave it out.
declare const setTimeout: (run: (value?: unknown) => void, ms: number) => unknown

export const PANEL = {
  plugin: 'live-status',
  component: 'Pane',
  requestId: 'live-status',
  props: {
    title: 'Live-Status',
    isFocused: false,
    bodyColumns: 45,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

// What stands beneath the mod in every test: the engine's own answers.
export const engine = (
  on: any,
  open: () => unknown = () => ({ value: { isPlaced: true } }),
  rateLimits: unknown[] = [],
  clock: { at: number } = { at: 1000 },
  store: Record<string, unknown> = {},
  panes?: { id: string }[],
) => {
  if (panes) on('ui.panes', () => ({ value: [...panes] }))
  // The tests read German unless one says otherwise, whatever the computer speaks.
  store.language ??= 'de'
  on('clock.every', () => ({ value: undefined }))
  on('clock.now', () => ({ value: clock.at }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: store[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  on('store.keys', () => ({ value: Object.keys(store) }))
  on('store.delete', (_: unknown, e: { key: string }) => {
    delete store[e.key]
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'live-status' } }))
  on('ui.open', open)
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 1000000, percent: 12, tokens: 120000 }, rateLimits },
  }))
  on('session.model', () => ({ value: 'claude-opus-5-6' }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
}

export const shown = async ($: any, surface: string): Promise<string> => {
  const ui = await $.ui.mount({ ...PANEL, surface })
  // A button's handle is a random number, which could hold any digits a test looks for.
  const tree = JSON.stringify(await ui.drawn()).replace(/"handle":\d+/g, '')
  await ui.unmount()
  return tree
}

// An agent's life, raised one event at a time as the engine does.
export const withAgents = (on: any, clock: { at: number }) => {
  const store: Record<string, unknown> = { 'session:alt': {} }
  const spawned: string[] = []
  const filled: any[] = []
  engine(on, undefined, undefined, clock, store)
  on('ui.panes', () => ({ value: [{ id: 'live-status' }] }) as any)
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('prompt.fill', (_: unknown, e: any) => {
    filled.push(e)
    return { isFilled: true }
  })
  on('agent.spawn', (_: unknown, e: { prompt: string }) => {
    spawned.push(e.prompt)
    return { model: 'claude-haiku-5-5', agentId: `a${spawned.length}` }
  })
  on('turn.complete', () => ({ text: '' }))
  return { store, spawned, filled }
}

export const spawn = ($: any, description: string, subagentType: string, more = {}) =>
  $.agent.spawn({ prompt: 'Aufgabe', description, subagentType, ...more })

/** Lets what runs in the background come to its end. */
export const settle = (ms = 20): Promise<unknown> => new Promise(done => setTimeout(done, ms))
