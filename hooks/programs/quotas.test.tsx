import { expect, test } from 'claude-code/testing'
import { engine, settle, shown } from '../test-kit'
import { quotasIn } from './quotas'

const SAID = [
  'antigravity\tGemini Models\tWeekly Limit Remaining\t94\t2027-01-08T00:00:00Z',
  'antigravity\tGemini Models\tFive Hour Limit Remaining\t75\t2027-01-01T05:00:00Z',
  'antigravity\tClaude and GPT models\tWeekly Limit Remaining\t0\t2027-01-08T00:00:00Z',
  'codex\t{"id":2,"result":{"accountId":"secret","rateLimits":{"primary":{"usedPercent":5,"windowDurationMins":300,"resetsAt":1798779600},"secondary":{"usedPercent":18,"windowDurationMins":10080,"resetsAt":null}}}}',
].join('\n')

test('the answers are read, and nothing of the account but its limits is kept', () => {
  expect(quotasIn(SAID)).toEqual([
    { by: 'codex', name: 'Codex', limits: [{ kind: 'five_hour', percentUsed: 5, resetsAt: '2027-01-01T05:00:00.000Z' }, { kind: 'seven_day', percentUsed: 18 }] },
    { by: 'antigravity', name: 'Gemini', limits: [{ kind: 'five_hour', percentUsed: 25, resetsAt: '2027-01-01T05:00:00Z' }, { kind: 'seven_day', percentUsed: 6, resetsAt: '2027-01-08T00:00:00Z' }] },
    { by: 'antigravity', name: 'Claude and GPT', limits: [{ kind: 'seven_day', percentUsed: 100, resetsAt: '2027-01-08T00:00:00Z' }] },
  ])
  expect(quotasIn('')).toEqual([])
  expect(quotasIn('codex\t{"id":2,"error":{"message":"not signed in"}}\ncodex\t{"id":2,"res')).toEqual([])
})

test('on Linux the last card says what is left in the other tools, though none of them is at work', async ($, on) => {
  engine(on, undefined, [], { at: Date.parse('2027-01-01T03:00:00Z') })
  on('session.cwd', () => ({ value: '/game' }))
  on('session.info', () => ({ value: { platform: 'linux' } }) as any)
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: '/mod' } }))
  on('process.run', (_: unknown, e: any) => ({ value: { exitCode: 0, stdout: e.argv?.[1]?.endsWith('quota-linux.sh') ? SAID : '', stderr: '' } }) as any)
  await $.session.start({ cwd: '/game', surface: 'desktop', isInteractive: true })
  await settle()
  for (const surface of ['desktop', 'terminal']) {
    const tree = await shown($, surface)
    expect(tree).toContain('Left in other tools')
    expect(tree).toContain('95%')
    expect(tree).toContain('Claude and GPT')
    expect(tree).not.toContain('secret')
  }
  const cards = [...(await shown($, 'desktop')).matchAll(/"card-(\w+)"/g)].map(m => m[1])
  expect(cards.at(-1)).toBe('quotas')
})
