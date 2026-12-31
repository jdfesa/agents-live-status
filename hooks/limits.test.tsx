import { expect, test } from 'claude-code/testing'
import { engine, shown } from './test-kit'

test('the limits show their percent, and are marked only while the plan is used', async ($, on) => {
  engine(on, undefined, [
    { kind: 'five_hour', percentUsed: 71, resetsAt: new Date(1000 + 43 * 60_000).toISOString() },
    { kind: 'seven_day', percentUsed: 99.7, resetsAt: new Date(1000 + 50 * 3_600_000).toISOString() },
  ])
  on('turn.complete', () => ({ text: '' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) {
    const tree = await shown($, surface)
    expect(tree).toContain('71')
    expect(tree).toContain('99')
    expect(tree).toContain('neu in 43 Min.')
    expect(tree).toContain('neu in 2 T. 2 Std.')
    expect(tree).not.toContain('wird verbraucht')
  }

  await ($ as any).turn.start({ text: 'Los', turnId: 't1' })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile']) expect(await shown($, surface)).toContain('wird verbraucht')

  await ($ as any).turn.complete({ turnId: 't1', reason: 'answer', answer: '' })
  expect(await shown($, 'desktop')).not.toContain('wird verbraucht')
})

test('a limit whose reset has passed is empty again, and a moved one is taken over', async ($, on) => {
  engine(on, undefined, [{ kind: 'five_hour', percentUsed: 88, resetsAt: new Date(500).toISOString() }])
  on('session.measure', (_: unknown, e: any) => ({ changed: e.changed }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const over = await shown($, 'terminal')
  expect(over).toContain('zurückgesetzt')
  expect(over).not.toContain('88')

  await ($ as any).session.measure({
    context: { window: 1000000 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 42 }],
    changed: ['rateLimits'],
  })
  expect(await shown($, 'terminal')).toContain('42')
})

test('the forecast says whether a limit lasts, and names the one that does not', async ($, on) => {
  const H = 3_600_000
  const five = (percentUsed: number, left: number) => ({ kind: 'five_hour', percentUsed, resetsAt: new Date(1000 + left * H).toISOString() })
  let limits = [five(38, 2.5)]
  engine(on, undefined, limits)
  on('session.measure', (_: unknown, e: any) => ({ changed: e.changed }))
  const measure = async (next: typeof limits) => {
    limits = next
    await ($ as any).session.measure({ context: { window: 1000000 }, rateLimits: limits, changed: ['rateLimits'] })
  }
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await shown($, 'desktop')).toContain('Reicht bei diesem Tempo bis zum Neustart')
  // 80 % in two and a half hours: the last fifth lasts 37 minutes more.
  await measure([five(80, 2.5)])
  for (const surface of ['desktop', 'terminal']) expect(await shown($, surface)).toContain('5 Stunden: bei diesem Tempo voll in ≈ 38 Min.')
  // Only just begun: too early to say.
  await measure([five(3, 4.9)])
  expect(await shown($, 'desktop')).not.toContain('diesem Tempo')
})
