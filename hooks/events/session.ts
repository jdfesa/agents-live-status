// The session: what happens as it starts, comes back or is reloaded, and what it says of the plan's limits.
import type { EngineInterface, On } from 'claude-code'
import { loadChimes } from '../chime'
import { setClock, tick } from '../clock'
import { addCommand } from '../command'
import { loadDurations } from '../durations'
import { loadOrder } from '../order'
import { mayOpenAgain, openOnce } from '../pane'
import { apart } from '../parts'
import { watchPhotos } from '../photo'
import { followOthers } from '../programs/follow'
import { EVERY, askQuotas } from '../programs/quotas'
import { readRoadmap } from '../roadmap'
import { changeUsage } from '../state'
import { settleAgents } from './spawns'

export async function measure($: EngineInterface): Promise<void> {
  const u = await $.session.usage()
  const model = await $.session.model()
  await setClock($, await $.clock.now())
  await changeUsage($, prev => ({ ...prev, model, limits: u.rateLimits }))
}

/** What is looked for again with every turn: a window for the panel, new pictures, other programs, the road map, lost agents. */
export function lookAround($: EngineInterface): void {
  void openOnce($)
  void watchPhotos($)
  void followOthers($)
  void readRoadmap($)
  void settleAgents($).catch(() => undefined)
}

export const session = (on: On): void => {
  on('session.start', ($, e, next) => apart($, 'Panel', e, next, async pass => {
    const started = await pass(e)
    await addCommand($)
    await measure($)
    await loadDurations($)
    // Version 0.4 kept what each session did under these keys.
    for (const key of await $.store.keys()) if (key.startsWith('session:')) await $.store.delete(key)
    lookAround($)
    await loadChimes($)
    await loadOrder($)
    $.clock.every(1000, () => void tick($))
    void askQuotas($)
    $.clock.every(EVERY, () => void askQuotas($))
    return started
  }))

  // A limit moved a whole point.
  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) await changeUsage($, prev => ({ ...prev, limits: e.rateLimits }))
    return next(e)
  })

  on('session.attach', async ($, e, next) => {
    const attached = await next(e)
    void openOnce($)
    return attached
  })

  // A reload that finds this plugin unchanged may keep it running, and then nothing here starts anew.
  on('command.run', { command: 'reload-plugins' }, ($, e, next) => {
    mayOpenAgain()
    $.clock.after(1500, () => void openOnce($))
    return next(e)
  })
}
