import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown } from './test-kit'

test('the newest picture of the project shows, the others can be leafed to, and a click opens the one shown', async ($, on) => {
  engine(on, undefined, [], { at: 10 * 60_000 })
  on('session.cwd', () => ({ value: 'D:/Spiel' }))
  on('session.info', () => ({ value: { platform: 'windows' } }) as any)
  on('env.get', () => ({ value: 'Windows_NT' }))
  on('fs.exists', () => ({ value: true }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: 'C:/mod' } }))
  let opened = ''
  on('process.run', (_: unknown, e: any) => {
    opened = JSON.stringify(e)
    return { value: { exitCode: 0, stdout: '', stderr: '' } } as any
  })
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
  on('process.spawn', async function* (_: unknown, __: unknown) {
    yield { stream: 'stdout', text: `BILD\tD:\\Spiel\\Fotos\\alt.png\t60000\t1920\t1080\t${png}\r\n\r\nBILD\tD:\\Spiel\\Fo` }
    yield { stream: 'stdout', text: `tos\\neu.png\t300000\t1920\t1080\t${png}\r\nLISTE\tD:\\Spiel\\Fotos\\neu.png|300000\tD:\\Spiel\\Fotos\\alt.png|60000\r\n` }
    return { value: { code: 0, signal: null } }
  } as any)
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: 'D:/Spiel', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  const tree = await shown($, 'desktop')
  expect(tree).toContain(png)
  expect(tree.lastIndexOf('Fotos/neu.png')).toBeGreaterThan(tree.lastIndexOf('Agenten'))
  expect(tree.split('neu.png').length).toBe(2)
  expect(tree).not.toContain('alt.png')
  expect(await shown($, 'terminal')).not.toContain(png)

  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'photo-open' })
  expect(opened).toContain('neu.png')
  expect(tree).toContain('Bild 1 von 2')
  expect(tree).not.toContain('photo-newer')

  await ui.press({ key: 'photo-older' })
  const drawn = async () => JSON.stringify(await ui.drawn())
  const older = await drawn()
  expect(older).toContain('Fotos/alt.png')
  expect(older).toContain('Bild 2 von 2')
  expect(older).not.toContain('photo-older')
  await ui.press({ key: 'photo-open' })
  expect(opened).toContain('alt.png')
  await ui.press({ key: 'photo-newer' })
  expect(await drawn()).toContain('Fotos/neu.png')
  await ui.unmount()
})

test('on a Mac the pictures are looked for by the shell script, and a wide pane is filled', async ($, on) => {
  engine(on)
  on('session.cwd', () => ({ value: '/game' }))
  on('session.info', () => ({ value: { platform: 'macos' } }) as any)
  on('env.get', () => ({ value: '/Users/me' }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: '/mod' } }))
  let started = ''
  on('process.spawn', async function* (_: unknown, e: any) {
    started = JSON.stringify(e)
    return { value: { code: 0, signal: null } }
  } as any)
  await $.session.start({ cwd: '/game', surface: 'desktop', isInteractive: true })
  expect(started).toContain('/bin/zsh')
  expect(started).toContain('/mod/hooks/photo.sh')
  const ui = await ($ as any).ui.mount({ ...PANEL, props: { ...PANEL.props, bodyColumns: 120 }, surface: 'desktop' })
  // 120 columns of 9 pixels, less 2.
  expect(JSON.stringify(await ui.drawn())).toContain('"width":1078')
  await ui.unmount()
})

test('on a Mac the picture card stands without a picture, and the home folder is not searched', async ($, on) => {
  engine(on)
  on('session.cwd', () => ({ value: '/Users/me' }))
  on('session.info', () => ({ value: { platform: 'macos' } }) as any)
  on('env.get', () => ({ value: '/Users/me' }))
  let started = 0
  on('process.spawn', async function* () {
    started++
    return { value: { code: 0, signal: null } }
  } as any)
  await $.session.start({ cwd: '/Users/me', surface: 'desktop', isInteractive: true })
  expect(await shown($, 'desktop')).toMatch(/No picture found yet|Noch kein Bild gefunden/)
  expect(started).toBe(0)
})

test('on Windows every folder is searched, but not the home folder or a whole drive', async ($, on) => {
  engine(on)
  let cwd = 'D:\\Notes'
  on('session.cwd', () => ({ value: cwd }))
  on('session.info', () => ({ value: { platform: 'windows' } }) as any)
  on('env.get', () => ({ value: 'C:\\Users\\Me' }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: 'C:/mod' } }))
  on('tool.call', () => ({ result: {} }))
  const roots: string[] = []
  on('process.spawn', async function* (_: unknown, e: any) {
    roots.push(JSON.stringify(e))
    return { value: { code: 0, signal: null } }
  } as any)
  await $.session.start({ cwd, surface: 'desktop', isInteractive: true })
  expect(await shown($, 'desktop')).toMatch(/No picture found yet|Noch kein Bild gefunden/)
  expect(roots.length).toBe(1)
  for (const no of ['c:/users/me/', 'C:\\Users', 'D:\\']) {
    cwd = no
    await $.tool.call({ tool: 'Bash', command: 'ls' })
  }
  expect(roots.length).toBe(1)
})
