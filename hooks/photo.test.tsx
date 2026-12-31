import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown } from './test-kit'

test('the newest picture of the project shows, the others can be leafed to, and a click opens the one shown', async ($, on) => {
  engine(on, undefined, [], { at: 10 * 60_000 })
  on('session.cwd', () => ({ value: 'D:/game' }))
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
    yield { stream: 'stdout', text: `PICTURE\tD:\\game\\Photos\\old.png\t60000\t1920\t1080\t${png}\r\n\r\nPICTURE\tD:\\game\\Pho` }
    yield { stream: 'stdout', text: `tos\\new.png\t300000\t1920\t1080\t${png}\r\nLIST\tD:\\game\\Photos\\new.png|300000\tD:\\game\\Photos\\old.png|60000\r\n` }
    return { value: { code: 0, signal: null } }
  } as any)
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: 'D:/game', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  const tree = await shown($, 'desktop')
  expect(tree).toContain(png)
  expect(tree.lastIndexOf('Photos/new.png')).toBeGreaterThan(tree.lastIndexOf('Agents'))
  expect(tree.split('new.png').length).toBe(2)
  expect(tree).not.toContain('old.png')
  expect(await shown($, 'terminal')).not.toContain(png)

  const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'desktop' })
  await ui.press({ key: 'photo-open' })
  expect(opened).toContain('new.png')
  expect(tree).toContain('Picture 1 of 2')
  expect(tree).not.toContain('photo-newer')

  await ui.press({ key: 'photo-older' })
  const drawn = async () => JSON.stringify(await ui.drawn())
  const older = await drawn()
  expect(older).toContain('Photos/old.png')
  expect(older).toContain('Picture 2 of 2')
  expect(older).not.toContain('photo-older')
  await ui.press({ key: 'photo-open' })
  expect(opened).toContain('old.png')
  await ui.press({ key: 'photo-newer' })
  expect(await drawn()).toContain('Photos/new.png')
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
  expect(await shown($, 'desktop')).toMatch(/No picture found yet|No picture found yet/)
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
  expect(await shown($, 'desktop')).toMatch(/No picture found yet|No picture found yet/)
  expect(roots.length).toBe(1)
  for (const no of ['c:/users/me/', 'C:\\Users', 'D:\\']) {
    cwd = no
    await $.tool.call({ tool: 'Bash', command: 'ls' })
  }
  expect(roots.length).toBe(1)
})
