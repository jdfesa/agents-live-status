// How long the last agents of each type took, in milliseconds, so that the next can be estimated; kept across sessions.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

const typical = atom({ plugin: 'live-status', key: 'typical' } as const, {})
const DURATIONS = 'durations'

const durationsIn = (kept: unknown): Record<string, number[]> => {
  if (!kept || typeof kept !== 'object') return {}
  return Object.fromEntries(
    Object.entries(kept).map(([type, list]) => [type, Array.isArray(list) ? list.filter(n => typeof n === 'number') : []]),
  )
}

export async function typicalNow($: EngineInterface): Promise<Record<string, number[]>> {
  return read($, typical)
}

export async function loadDurations($: EngineInterface): Promise<void> {
  const learned = durationsIn(await $.store.get(DURATIONS))
  await update($, typical, () => learned)
}

/** Remembers how long an agent took. */
export async function learn($: EngineInterface, type: string, ms: number): Promise<void> {
  const kept = durationsIn(await $.store.get(DURATIONS))
  const next = { ...kept, [type]: [...(kept[type] ?? []), ms].slice(-15) }
  await $.store.set(DURATIONS, next)
  await update($, typical, () => next)
}
