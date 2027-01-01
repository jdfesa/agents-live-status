// The cards in a terminal that shows pictures, and how wide they are in the app.
import { expect, test } from 'claude-code/testing'
import { PANEL, engine, shown } from '../test-kit'

for (const term of ['xterm-kitty', 'xterm-256color'])
  test(`on Linux a terminal that shows pictures gets the cards of the app, another one the text (${term})`, async ($, on) => {
    engine(on)
    on('session.cwd', () => ({ value: '/game' }))
    on('session.info', () => ({ value: { platform: 'linux' } }) as any)
    on('env.get', (_: unknown, e: any) => ({ value: JSON.stringify(e).includes('TERM') ? term : '/home/me' }))
    on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: '/mod' } }))
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    let opened = ''
    const made: string[] = []
    on('process.run', (_: unknown, e: any) => {
      const said = JSON.stringify(e)
      if (said.includes('gdk-pixbuf')) made.push(said)
      else if (!said.includes('quota-linux.sh')) opened = said
      return { value: { exitCode: 0, stdout: said.includes('gdk-pixbuf') ? png : '', stderr: '' } } as any
    })
    let started = ''
    on('process.spawn', async function* (_: unknown, e: any) {
      if (JSON.stringify(e).includes('follow-linux.sh')) {
        const said = (payload: object) => `codex\ts1\tlogin-form\t${JSON.stringify({ timestamp: new Date().toISOString(), type: 'event_msg', payload })}\n`
        yield { stream: 'stdout', text: said({ type: 'task_started' }) + said({ type: 'item_completed', item: { type: 'UserMessage', content: [{ text: 'Fix the form' }] } }) }
        return { value: { code: 0, signal: null } }
      }
      started = JSON.stringify(e)
      yield { stream: 'stdout', text: `PICTURE\t/game/new.png\t2000\t1600\t800\t${png}\nPICTURE\t/game/old.png\t1000\t1600\t800\t${png}\nLIST\t/game/new.png|2000\t/game/old.png|1000\n` }
      return { value: { code: 0, signal: null } }
    } as any)
    await $.session.start({ cwd: '/game', surface: 'terminal', isInteractive: true })
    await shown($, 'terminal')
    expect(started).toContain('"bash","/mod/hooks/photo-linux.sh","/game"')

    const ui = await ($ as any).ui.mount({ ...PANEL, surface: 'terminal' })
    const drawn = async () => JSON.stringify(await ui.drawn())
    if (term === 'xterm-256color') {
      expect(await drawn()).toContain('Usage limits')
      expect(await drawn()).not.toContain('"Image"')
      expect(await drawn()).toContain('"Codex"," · ","1 at work"')
      expect(await drawn()).toContain('Fix the form')
      expect(await drawn()).toContain('worktree login-form')
      expect(made.length).toBe(0)
      await ui.unmount()
      return
    }
    // Each row of cells is filled from edge to edge: 45 columns, the first of them the button's own.
    expect(await drawn()).toContain('"overflowY":"scroll"')
    const rows = (JSON.parse(await drawn()).children[0].children[0].children as any[]).filter(x => x.props?.flexDirection === 'row')
    expect(rows.length).toBeGreaterThan(3)
    for (const row of rows) {
      const wide = [...JSON.stringify(row).matchAll(/"columns":(\d+)/g)].reduce((n, m) => n + Number(m[1]), 0)
      expect(wide + row.children.length).toBe(45)
    }
    expect(await drawn()).toContain('Picture 1 of 2')
    await ui.press({ key: 'photo-older' })
    expect(await drawn()).toContain('Picture 2 of 2')
    await ui.press({ key: 'photo-open' })
    expect(opened).toContain('/game/old.png')

    // What did not change is not made again.
    const before = made.length
    await ui.drawn()
    expect(made.length).toBe(before)
    await ui.press({ key: 'look-lead' })
    expect(await drawn()).toContain('No task text known.')
    // Codex has a card of its own, with Clawd in its shirt.
    expect(await drawn()).toContain('Codex: 1 at work')
    await ui.press({ key: 'look-codex-s1' })
    expect(await drawn()).toContain('Fix the form')
    expect(made.some(x => x.includes('height%3D%225.5%22%20fill%3D%22%235a52d6%22'))).toBe(true)
    await ui.unmount()
  })
