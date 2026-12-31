import { expect, test } from 'claude-code/testing'
import { PANEL, engine, settle } from './test-kit'

test('a tone sounds when Claude is done after a while or asks, and not once it is switched off', async ($, on) => {
  const clock = { at: 100_000 }
  const store: Record<string, unknown> = {}
  engine(on, undefined, [], clock, store)
  on('session.info', () => ({ value: { platform: 'windows' } }) as any)
  on('env.get', () => ({ value: 'Windows_NT' }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: 'C:/mod' } }))
  const heard: string[] = []
  on('process.run', (_: unknown, e: any) => {
    const sound = /(done|ask)\.wav/.exec(JSON.stringify(e))
    if (sound) heard.push(sound[1]!)
    return { value: { exitCode: 0, stdout: '', stderr: '' } } as any
  })
  on('turn.complete', () => ({ text: '' }))
  on('classic.PermissionRequest', () => ({}))
  const turn = async (ms: number, reason = 'answer') => {
    await ($ as any).turn.start({ text: 'Los', turnId: 't' })
    clock.at += ms
    await ($ as any).turn.complete({ turnId: 't', reason, answer: '' })
    await settle()
    clock.at += 10_000
  }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await turn(4_000)
  await turn(60_000, 'aborted')
  expect(heard).toEqual([])
  await turn(60_000)
  expect(heard).toEqual(['done'])
  await ($ as any).classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' } })
  await settle()
  expect(heard).toEqual(['done', 'ask'])

  clock.at += 10_000
  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'chimes' })
  expect(store.chimes).toBe(false)
  await turn(60_000)
  expect(heard).toEqual(['done', 'ask'])
  await ui.unmount()
})

test('on Linux the tone is played by the sound system, else by the app, and a terminal can turn it off', async ($, on) => {
  const clock = { at: 100_000 }
  const store: Record<string, unknown> = {}
  engine(on, undefined, [], clock, store)
  on('session.info', () => ({ value: { platform: 'linux' } }) as any)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: '/mod' } }))
  let exitCode = 0
  const heard: string[] = []
  on('process.run', (_: unknown, e: any) => {
    if (JSON.stringify(e).includes('/mod/sounds/ask.wav')) heard.push('system')
    return { value: { exitCode, stdout: '', stderr: '' } } as any
  })
  on('audio.play', () => {
    heard.push('app')
    return { value: undefined } as any
  })
  on('classic.PermissionRequest', () => ({}))
  const ask = async () => {
    clock.at += 10_000
    await ($ as any).classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: 'ls' } })
    await settle()
  }
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await ask()
  expect(heard).toEqual(['system'])
  exitCode = 127
  await ask()
  expect(heard).toEqual(['system', 'system', 'app'])

  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'terminal' })
  await ui.press({ key: 'chimes' })
  expect(store.chimes).toBe(false)
  await ask()
  expect(heard.length).toBe(3)
  await ui.unmount()
})
