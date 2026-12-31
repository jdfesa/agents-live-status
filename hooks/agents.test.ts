import { expect, test } from 'claude-code/testing'

import { ROLE, rowSvg, figureSvg, progressIn, reportIn, restOf, restOfPlan, restText, roleOf, suggestionsIn } from './agents'
import { heard } from './codex'
import { REDRAW, ticking } from './draw'
import { languageIn, setLanguage } from './lang'
import type { Agent, Others, Role, Status, Step } from '../types'

setLanguage('de')

const agent: Agent = { id: 'a', description: 'x', model: 'm', startedAt: 0, state: 'läuft', last: '' }

test('the subject comes from the type, then the task', () => {
  expect(roleOf('Explore', 'Bugs im Code', '')).toBe('suche')
  expect(roleOf('general-purpose', 'Login-Bug fixen', '')).toBe('code')
  expect(roleOf('general-purpose', 'Übersetzung prüfen', '')).toBe('test')
  expect(roleOf('general-purpose', 'Unreal Level bauen', '')).toBe('spiel')
  expect(roleOf('general-purpose', 'Startseite gestalten: Layout und Farben', '')).toBe('design')
  expect(roleOf('general-purpose', 'Logo zeichnen', '')).toBe('grafik')
  expect(roleOf('general-purpose', 'Schrittgeräusche: Sounds aussuchen', '')).toBe('ton')
  expect(roleOf('general-purpose', 'Hallo', '')).toBe('allround')
})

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

test('every figure is small enough, and holds no broken number', () => {
  for (const role of Object.keys(ROLE) as Role[])
    for (const mood of ['arbeitet', 'denkt', 'kaffee', 'fragt', 'fertig', 'fehler', 'schläft'] as const) {
      const art = figureSvg(role, mood) + rowSvg(130, { id: 'a', role, mood, name: '<b>', doing: '', note: '<b>', clock: '1 s', rest: {} })
      expect(art.length < 40_000).toBe(true)
      expect(art).not.toContain('NaN')
      expect(art).not.toContain('undefined')
      expect(art).not.toContain('<b>')
    }
})

test('a running clock carries its own next seconds, past the next redraw, and turns them at the right moment', () => {
  const art = ticking(0, 0, 57_200, {}, clock => `vor ${clock}`)
  const said = [...art.matchAll(/>vor ([^<]+)</g)].map(m => m[1])
  expect(said.slice(0, 5)).toEqual(['57 s', '58 s', '59 s', '1:00', '1:01'])
  expect(said.length * 1000).toBeGreaterThan(REDRAW + 2000)
  // 57.2 s is drawn as 57 until 57.5.
  expect(art).toContain('.k0{animation:tk 300ms linear 0ms}.k1{animation:tk 1000ms linear 300ms}.k2{animation:tk 1000ms linear 1300ms}')
})

test('a Codex session is an agent from its first record to its last, and what is no record changes nothing', () => {
  const at = Date.parse('2026-01-01T00:00:00Z')
  const said = (second: number, type: string, payload: object) =>
    `CODEX\ts1\tlogin-form\t${JSON.stringify({ timestamp: new Date(at + second * 1000).toISOString(), type, payload })}`
  const item = (second: number, it: object) => said(second, 'event_msg', { type: 'item_completed', item: it })
  const all = (lines: string[], known = { agents: [], calls: [] } as Others) => lines.reduce((k, l) => heard(k, l, at), known)
  const working = all([
    said(0, 'event_msg', { type: 'task_started' }),
    said(0, 'turn_context', { model: 'gpt-x' }),
    item(1, { type: 'UserMessage', content: [{ type: 'text', text: '\n# Fix the login bug\nIt fails.' }] }),
    item(2, { type: 'AgentMessage', content: [{ type: 'Text', text: '**Looking** at the form\nmore' }] }),
    item(9, { type: 'CommandExecution', id: 'c1', parsed_cmd: [{ cmd: 'npm test' }], exit_code: 1, duration: { secs: 3, nanos: 0 } }),
  ])
  expect(working.agents.length).toBe(1)
  expect(working.agents[0]).toMatchObject({ by: 'codex', worktree: 'login-form', state: 'läuft', startedAt: at, model: 'gpt-x', description: 'Fix the login bug', doing: 'Looking at the form' })
  expect(working.calls).toEqual([{ id: 'codex-s1-c1', tool: 'Bash', detail: 'npm test', agentId: 'codex-s1', startedAt: at + 6000, endedAt: at + 9000, state: 'fehler' }])

  const done = all([said(20, 'event_msg', { type: 'task_complete', last_agent_message: 'The form in [login.ts](/game/login.ts) is fixed.' })], working)
  expect(done.agents[0]).toMatchObject({ state: 'fertig', endedAt: at + 20_000, report: 'The form in login.ts is fixed.' })
  // The program goes after its work: that is no failure. Gone in the middle of it, it is one.
  expect(all(['ENDE\ts1'], done)).toBe(done)
  expect(all(['ENDE\ts1'], working).agents[0]!.state).toBe('fehler')
  const again = all([said(30, 'event_msg', { type: 'task_started' })], done).agents
  expect(again.map(x => [x.state, x.startedAt, x.endedAt])).toEqual([['läuft', at + 30_000, undefined]])

  for (const odd of ['', 'CODEX', 'CODEX\ts1\t\t{', 'CODEX\ts1\t\tnull', 'CODEX\ts2\t\t{"payload":{"type":"task_complete"}}', 'ENDE\ts2']) expect(all([odd], working)).toEqual(working)
})
