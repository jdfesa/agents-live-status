// How much is left of the plans of the other programs, at work here or not. quota-linux.sh asks them; this reads the answers.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Limit, Quota } from '../../types'
import { osName } from '../system'

const quotas = atom({ plugin: 'live-status', key: 'quotas' } as const, [])

/** How often they are asked. */
export const EVERY = 5 * 60_000

const kindOf = (minutes: number): string => (minutes === 300 ? 'five_hour' : minutes === 10_080 ? 'seven_day' : minutes % 1440 ? `${Math.round(minutes / 60)}_hours` : `${minutes / 1440}_days`)

const codexLimits = (json: string): Limit[] => {
  const { primary, secondary } = JSON.parse(json).result?.rateLimits ?? {}
  return [primary, secondary].flatMap(w =>
    typeof w?.usedPercent === 'number' ? [{ kind: kindOf(w.windowDurationMins ?? 0), percentUsed: w.usedPercent, ...(w.resetsAt && { resetsAt: new Date(w.resetsAt * 1000).toISOString() }) }] : [],
  )
}

const AGY_KIND: Record<string, string> = { 'Five Hour Limit Remaining': 'five_hour', 'Weekly Limit Remaining': 'seven_day' }

const inOrder = (list: Quota[]): Quota[] => [...list].sort((a, b) => Number(b.by === 'codex') - Number(a.by === 'codex'))

/** What the answers say, each plan with its shortest limit first. */
export const quotasIn = (said: string): Quota[] => {
  const found: Quota[] = []
  for (const line of said.split('\n')) {
    const [by, first = '', limit = '', left, resetsAt] = line.split('\t')
    if (by === 'codex') {
      try {
        const limits = codexLimits(first)
        if (limits.length) found.push({ by, name: 'Codex', limits })
      } catch {
        // Broken off: the next answer comes soon.
      }
      // Antigravity lends Claude and GPT models too, with a limit of their own: beside Claude's card that only confuses.
    } else if (by === 'antigravity' && /^gemini/i.test(first) && Number.isFinite(Number(left))) {
      const name = first.replace(/ models$/i, '')
      const one: Limit = { kind: AGY_KIND[limit] ?? limit.replace(/ remaining$/i, ''), percentUsed: 100 - Number(left), ...(resetsAt && { resetsAt }) }
      const known = found.find(q => q.by === by && q.name === name)
      if (known) known.limits = [one, ...known.limits].sort((a, b) => Number(b.kind === 'five_hour') - Number(a.kind === 'five_hour'))
      else found.push({ by, name, limits: [one] })
    }
  }
  return inOrder(found)
}

export async function quotasNow($: EngineInterface): Promise<Quota[]> {
  return read($, quotas)
}

let isAsking = false
/** Asks all of them. One that gives no answer, offline for instance, keeps what it said last. */
export async function askQuotas($: EngineInterface): Promise<void> {
  if (isAsking) return
  isAsking = true
  try {
    if ((await osName($)) !== 'linux') return
    const { CLAUDE_PLUGIN_ROOT: home } = await $.process.hookEnv()
    if (!home) return
    const { stdout } = await $.process.run(['bash', `${home}/hooks/programs/quota-linux.sh`], { timeoutMs: 30_000 })
    const fresh = quotasIn(stdout)
    // shortcut: who signs out stays listed until the session ends; have the script say so once somebody minds.
    if (fresh.length) await update($, quotas, known => inOrder([...fresh, ...known.filter(q => !fresh.some(f => f.by === q.by))]))
  } catch (error) {
    $.ui.log(`Quotas: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
  } finally {
    isAsking = false
  }
}
