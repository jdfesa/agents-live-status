// The way to the end of the whole project: what docs/roadmap.json (or, in German, Docs/fahrplan.json) of the session's
// folder says, read again when it changes.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Roadmap, Stretch } from '../types'
import { tr } from './lang'

const roadmap = atom({ plugin: 'live-status', key: 'roadmap' } as const, null as Roadmap | null)

// Whether every stretch shows its steps, or only the one that is next.
const isWide = atom({ plugin: 'live-status', key: 'isWayWide' } as const, false)

const FILES = ['docs/roadmap.json', 'Docs/roadmap.json', 'Docs/fahrplan.json']
let seen = ''

const clean = (x: unknown, max: number): string => String(x ?? '').replace(/[\s\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}]+/gu, ' ').trim().slice(0, max)
const STATES: Record<string, Stretch['state']> = { fertig: 'fertig', läuft: 'läuft', abnahme: 'abnahme', done: 'fertig', running: 'läuft', review: 'abnahme' }
const stateOf = (x: unknown): Stretch['state'] => STATES[String(x)] ?? 'offen'

/** What the file says, or null where it is no road map. */
export const roadmapIn = (text: string): Roadmap | null => {
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  // The keys may be English or German.
  const phases = raw?.phases ?? raw?.phasen
  if (!Array.isArray(phases)) return null
  const stretches: Stretch[] = phases.slice(0, 40).map((p: any) => {
    const hours = p?.hours ?? p?.stunden
    const steps = p?.steps ?? p?.schritte
    return {
      name: clean(p?.name, 80),
      state: stateOf(p?.state ?? p?.stand),
      ...(Array.isArray(hours) && hours.length === 2 && hours.every((n: unknown) => typeof n === 'number') && { hours: [hours[0], hours[1]] as [number, number] }),
      steps: (Array.isArray(steps) ? steps : []).slice(0, 20).map((s: any) => ({ name: clean(s?.name, 90), isDone: (s?.done ?? s?.fertig) === true })),
    }
  })
  return { goal: clean(raw.goal ?? raw.ziel, 120), stretches }
}

const number = (n: number): string => String(Math.round(n * 2) / 2).replace('.', tr('.', ','))
export const hoursText = ([from, to]: readonly [number, number]): string => `${number(from)}–${number(to)} ${tr('h', 'Std.')}`

/** The work still ahead, in hours: a stretch under way counts for the steps it has left, one that waits for approval for nothing. */
export const hoursLeft = (r: Roadmap): [number, number] =>
  r.stretches.reduce<[number, number]>(
    ([from, to], s) => {
      if (!s.hours || s.state === 'fertig' || s.state === 'abnahme') return [from, to]
      const share = s.steps.length ? s.steps.filter(x => !x.isDone).length / s.steps.length : 1
      return [from + s.hours[0] * share, to + s.hours[1] * share]
    },
    [0, 0],
  )

/** The road map to draw now, if the folder has one. */
export async function roadmapNow($: EngineInterface): Promise<Roadmap | null> {
  return read($, roadmap)
}

export async function isWayWide($: EngineInterface): Promise<boolean> {
  return await read($, isWide)
}

export async function widenWay($: EngineInterface): Promise<void> {
  await update($, isWide, prev => !prev)
}

/** How much of the way is behind, in whole percent: every stretch counts the same, one under way by its steps. */
export const percentOf = (r: Roadmap): number => {
  const sum = r.stretches.reduce((n, s) => n + (s.state === 'fertig' ? 1 : s.state === 'läuft' && s.steps.length ? s.steps.filter(x => x.isDone).length / s.steps.length : 0), 0)
  const percent = r.stretches.length ? (sum / r.stretches.length) * 100 : 0
  // 100 % only once all of it is done.
  return percent < 100 ? Math.min(99, Math.round(percent)) : 100
}

/** The stretch that waits for the person's word, and what comes after it. */
export const waitingIn = (r: Roadmap | null): { stretch: Stretch; next?: Stretch } | null => {
  const at = r ? r.stretches.findIndex(s => s.state === 'abnahme') : -1
  return r && at >= 0 ? { stretch: r.stretches[at]!, next: r.stretches.slice(at + 1).find(s => s.state === 'offen') } : null
}
export const acceptText = ({ stretch, next }: { stretch: Stretch; next?: Stretch }): string =>
  tr(`${stretch.name} is approved.${next ? ` Go on with: ${next.name}.` : ''}`, `${stretch.name} ist abgenommen.${next ? ` Weiter mit: ${next.name}.` : ''}`)

/** Reads the file again where it changed; a folder without one shows no road map. */
export async function readRoadmap($: EngineInterface): Promise<void> {
  try {
    const folder = await $.session.cwd()
    let path = ''
    let mark = ''
    for (const file of FILES) {
      path = `${folder}/${file}`
      mark = await $.fs.stat(path).then(s => `${path}|${s.mtimeMs}`, () => '')
      if (mark) break
    }
    if (mark === seen && Boolean(mark) === Boolean(await read($, roadmap))) return
    seen = mark
    const next = mark ? roadmapIn(String(await $.fs.read(path))) : null
    await update($, roadmap, () => next)
  } catch (error) {
    $.ui.log(`Roadmap: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
  }
}
