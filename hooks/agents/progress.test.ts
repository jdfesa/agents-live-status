import { expect, test } from 'claude-code/testing'
import type { Agent, Status, Step } from '../../types'
import { languageIn, setLanguage } from '../lang'
import { progressIn, reportIn, restOf, restOfPlan, restText, suggestionsIn } from './progress'
import { roleOf } from './roles'

setLanguage('de')

const agent: Agent = { id: 'a', description: 'x', model: 'm', startedAt: 0, state: 'läuft', last: '' }

test('progress and suggestions are read from plain and decorated lines', () => {
  expect(progressIn('Los.\nSTATUS: 10 % | Liest Dateien\nmehr\n**STATUS: 40% | Schreibt**')).toEqual({ percent: 40, doing: 'Schreibt' })
  expect(progressIn('Der HTTP-Status: 40 % der Fälle')).toBeUndefined()
  expect(suggestionsIn('a\nVORSCHLAG: Eins.\n2. VORSCHLAG 2: Zwei.\nMein VORSCHLAG: nicht')).toEqual(['Eins.', 'Zwei.'])
  expect(suggestionsIn('**Verbesserungsvorschlag:** `Knopf` größer machen.\nVorschlag:\nEin Vorschlag wäre: nein')).toEqual(['Knopf` größer machen.'])
})

test('the remaining time follows the own pace, and the usual length early on', () => {
  expect(restText(restOf(agent, 5000, undefined))).toBe('Restzeit noch offen')
  expect(restOf(agent, 30_000, 120_000).ms).toBe(90_000)
  // A first guess right at the start is no pace.
  expect(restOf({ ...agent, percent: 10, percentAt: 2000 }, 5000, undefined).ms).toBeUndefined()
  // 50 % after 60 s, now 80 s in.
  expect(restOf({ ...agent, percent: 50, percentAt: 60_000 }, 80_000, undefined).ms).toBe(40_000)
  expect(restText({ ms: -1 })).toBe('dauert länger als geschätzt')
  expect(restText({ ms: 125_000 })).toBe('noch ≈ 2 Min.')
})

test('English lines are read as well, and the estimate is said in English', () => {
  expect(suggestionsIn('SUGGESTION: One.\n- **Improvement suggestion 2:** Two.\nMy suggestion: no')).toEqual(['One.', 'Two.'])
  expect(roleOf('general-purpose', 'Draw a logo', '')).toBe('grafik')
  setLanguage('en')
  expect(restText({ ms: 125_000 })).toBe('≈ 2 min left')
  setLanguage('de')
  expect(['de', 'German', ' EN ', 'english', 'auto', undefined].map(languageIn)).toEqual(['de', 'de', 'en', 'en', undefined, undefined])
})

test('a report is known by its first real sentence', () => {
  expect(reportIn('# Bericht\n\nSTATUS: 100 % | fertig\n- **Zwei** Fehler gefunden.\nMehr')).toBe('Zwei Fehler gefunden.')
  expect(reportIn('')).toBe('')
  expect(reportIn('Verbesserungsvorschlag: Mehr Platz.\nVorschläge gab es keine.')).toBe('Vorschläge gab es keine.')
})

test('the plan gives an estimate only once a step of this turn is done', () => {
  const s: Status = { phase: 'tool', prompt: '', turnStartedAt: 0, calls: 0, outcome: '', stepsBefore: 1 }
  const steps = (['completed', 'in_progress', 'pending'] as const).map((status): Step => ({ content: 'x', status }))
  expect(restOfPlan(s, steps, 10_000).ms).toBeUndefined()
  expect(restOfPlan({ ...s, stepsBefore: 0, stepAt: 10_000 }, steps, 12_000).ms).toBe(18_000)
})
