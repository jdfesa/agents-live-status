import { expect, test } from 'claude-code/testing'
import type { Agent, Status, Step } from '../../types'
import { progressIn, reportIn, restOf, restOfPlan, restText, suggestionsIn } from './progress'

const agent: Agent = { id: 'a', description: 'x', model: 'm', startedAt: 0, state: 'running', last: '' }

test('progress and suggestions are read from plain and decorated lines', () => {
  expect(progressIn('Go.\nSTATUS: 10 % | Reads files\nmore\n**STATUS: 40% | Writes**')).toEqual({ percent: 40, doing: 'Writes' })
  expect(progressIn('The HTTP status: 40 % of the cases')).toBeUndefined()
  expect(suggestionsIn('a\nSUGGESTION: One.\n2. SUGGESTION 2: Two.\nMy SUGGESTION: no')).toEqual(['One.', 'Two.'])
  expect(suggestionsIn('**Improvement suggestion:** `Button` a size up.\nSuggestion:\nOne suggestion would be: no')).toEqual(['Button` a size up.'])
})

test('the remaining time follows the own pace, and the usual length early on', () => {
  expect(restText(restOf(agent, 5000, undefined))).toBe('time left unknown')
  expect(restOf(agent, 30_000, 120_000).ms).toBe(90_000)
  // A first guess right at the start is no pace.
  expect(restOf({ ...agent, percent: 10, percentAt: 2000 }, 5000, undefined).ms).toBeUndefined()
  // 50 % after 60 s, now 80 s in.
  expect(restOf({ ...agent, percent: 50, percentAt: 60_000 }, 80_000, undefined).ms).toBe(40_000)
  expect(restText({ ms: -1 })).toBe('takes longer than estimated')
  expect(restText({ ms: 125_000 })).toBe('≈ 2 min left')
})

test('a report is known by its first real sentence', () => {
  expect(reportIn('# Report\n\nSTATUS: 100 % | done\n- **Two** faults found.\nMore')).toBe('Two faults found.')
  expect(reportIn('')).toBe('')
  expect(reportIn('Improvement suggestion: More room.\nThere were no others.')).toBe('There were no others.')
})

test('the plan gives an estimate only once a step of this turn is done', () => {
  const s: Status = { phase: 'tool', prompt: '', turnStartedAt: 0, calls: 0, outcome: '', stepsBefore: 1 }
  const steps = (['completed', 'in_progress', 'pending'] as const).map((status): Step => ({ content: 'x', status }))
  expect(restOfPlan(s, steps, 10_000).ms).toBeUndefined()
  expect(restOfPlan({ ...s, stepsBefore: 0, stepAt: 10_000 }, steps, 12_000).ms).toBe(18_000)
})
