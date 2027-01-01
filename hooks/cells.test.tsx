import { expect, test } from 'claude-code/testing'
import { still } from './cells'
import { ticking } from './draw'
import { PANEL, engine } from './test-kit'

test('a still drawing is dark, and shows of a running clock its first second', () => {
  const s = still(`<style>.t{fill:#000}@media (prefers-color-scheme:dark){.t{fill:#fff}.s{fill:#eee}}.x{y:1}</style>${ticking(0, 0, 5000, {})}`)
  expect(s).toContain('.t{fill:#000}.t{fill:#fff}.s{fill:#eee}.x{y:1}')
  expect(s).not.toContain('@media')
  expect(s).toContain('.k0{opacity:1}')
})

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

test('a first try that is broken off does not leave the panel as text', async ($, on) => {
  engine(on)
  on('session.cwd', () => ({ value: '/game' }))
  on('session.info', () => ({ value: { platform: 'linux' } }) as any)
  on('env.get', () => ({ value: 'xterm-kitty' }))
  let tries = 0
  on('process.run', (_: unknown, e: any) => {
    if (!JSON.stringify(e).includes('gdk-pixbuf')) return { value: { exitCode: 0, stdout: '', stderr: '' } } as any
    // What a drawing that a newer one overtakes sees of its conversion.
    if (++tries === 1) throw new Error('aborted')
    return { value: { exitCode: 0, stdout: PNG, stderr: '' } } as any
  })
  await $.session.start({ cwd: '/game', surface: 'terminal', isInteractive: true })
  const drawn = async (): Promise<string> => {
    const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'terminal' })
    const tree = JSON.stringify(await ui.drawn())
    await ui.unmount()
    return tree
  }
  await drawn()
  expect(await drawn()).toContain('"Image"')
})

test('where no picture ever comes out the panel stays text, and it is not tried for ever', async ($, on) => {
  engine(on)
  on('session.cwd', () => ({ value: '/game' }))
  on('session.info', () => ({ value: { platform: 'linux' } }) as any)
  on('env.get', () => ({ value: 'xterm-kitty' }))
  let tries = 0
  on('process.run', (_: unknown, e: any) => {
    if (JSON.stringify(e).includes('gdk-pixbuf')) tries++
    return { value: { exitCode: 127, stdout: '', stderr: '' } } as any
  })
  await $.session.start({ cwd: '/game', surface: 'terminal', isInteractive: true })
  for (let i = 0; i < 12; i++) {
    const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'terminal' })
    expect(JSON.stringify(await ui.drawn())).toContain('Usage limits')
    await ui.unmount()
  }
  expect(tries).toBeLessThan(10)
})
