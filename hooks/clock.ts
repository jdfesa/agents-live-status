// The time the panel shows. Every change of it has the panel drawn again.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import { isLingering } from './agents/rows'
import { REDRAW } from './draw'
import { othersNow } from './programs/follow'
import { agentsNow, statusNow } from './state'

const now = atom({ plugin: 'live-status', key: 'now' } as const, 0)

// When a surface that shows its clocks as text last drew.
let textDrawnAt = 0
export const drewText = (at: number): void => {
  textDrawnAt = at
}

export async function setClock($: EngineInterface, at: number): Promise<void> {
  await update($, now, () => at)
}

/** Reading `now` has the panel redrawn with it; the time itself is asked for, since the last tick may be a while ago. */
export async function clockNow($: EngineInterface): Promise<number> {
  return Math.max(await read($, now), await $.clock.now())
}

/** Once a second. A drawn clock runs by itself, one in text needs every tick. When nothing runs, once a minute does for the limits. */
export async function tick($: EngineInterface): Promise<void> {
  const s = await statusNow($)
  const list = [...(await agentsNow($)), ...(await othersNow($)).agents]
  const at = await $.clock.now()
  const before = await read($, now)
  const isIdle = s.phase === 'ready' && !list.some(a => a.state === 'running' || isLingering(a, at - 2000))
  const isText = at - textDrawnAt < 3000
  const hasCelebrated = list.some(a => isLingering(a, before) && !isLingering(a, at))
  if (at - before < (isIdle ? 60_000 : isText || hasCelebrated ? 0 : REDRAW)) return
  await update($, now, () => at)
}
