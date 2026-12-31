// The limits of the person's plan: how full they are, and whether they last until the reset. Pure functions.
import type { Agent, Limit, Status } from '../types'
import { AMBER, BAR, GREEN, PAD, PHASE_COLOR, RED, cardHead, chip, fit, slab, svg, text, widthOf } from './draw'
import { percentText, tr } from './lang'
import type { Both } from './lang'

const LIMIT_NAME: Record<string, Both> = {
  five_hour: ['5 hours', '5 Stunden'],
  seven_day: ['Week', 'Woche'],
  seven_day_opus: ['Week · Opus', 'Woche · Opus'],
  seven_day_sonnet: ['Week · Sonnet', 'Woche · Sonnet'],
  spend_limit: ['Spending', 'Ausgaben'],
}
const limitName = (kind: string): string => {
  const known = LIMIT_NAME[kind]
  return known ? tr(...known) : kind.replace(/_/g, ' ')
}

const until = (ms: number): string => {
  const min = Math.max(1, Math.ceil(ms / 60000))
  if (min < 60) return tr(`${min} min`, `${min} Min.`)
  const h = Math.floor(min / 60)
  if (h < 24) return tr(`${h} h ${min % 60} min`, `${h} Std. ${min % 60} Min.`)
  return tr(`${Math.floor(h / 24)} d ${h % 24} h`, `${Math.floor(h / 24)} T. ${h % 24} Std.`)
}

export type LimitRow = { name: string; percent: number; level: 'low' | 'mid' | 'high'; note: string }

/** The limits as a person reads them; a window whose reset has passed is empty again. */
export const limitRows = (limits: Limit[], at: number): LimitRow[] =>
  limits.map(l => {
    const left = l.resetsAt ? Date.parse(l.resetsAt) - at : NaN
    const isOver = left <= 0
    const used = isOver ? 0 : Math.max(0, l.percentUsed)
    // 100 % only once the limit is really reached.
    const percent = used < 100 ? Math.min(99, Math.round(used)) : Math.round(used)
    return {
      name: limitName(l.kind),
      percent,
      level: percent >= 85 ? 'high' : percent >= 65 ? 'mid' : 'low',
      note: isOver ? tr('reset', 'zurückgesetzt') : Number.isFinite(left) ? tr(`resets in ${until(left)}`, `neu in ${until(left)}`) : '',
    }
  })

const HOUR = 3_600_000
// How long a window lasts, where that is known.
const windowOf = (kind: string): number | undefined => (kind === 'five_hour' ? 5 * HOUR : kind.startsWith('seven_day') ? 168 * HOUR : undefined)

export type Forecast = { text: string; short: string; level: 'low' | 'mid' }

/**
 * Whether the limits last until they start anew, at the average pace since each began. The first tenth of a window says
 * too little about it; the one that is used up first is named.
 */
export const forecastOf = (limits: Limit[], at: number): Forecast | null => {
  const known = limits.flatMap(l => {
    const whole = windowOf(l.kind)
    const left = l.resetsAt ? Date.parse(l.resetsAt) - at : NaN
    if (whole === undefined || !(left > 0) || l.percentUsed >= 100) return []
    const gone = whole - left
    return gone < whole / 10 ? [] : [{ name: limitName(l.kind), left, full: l.percentUsed > 0 ? ((100 - l.percentUsed) * gone) / l.percentUsed : Infinity }]
  })
  if (!known.length) return null
  const first = known.filter(x => x.full < x.left).sort((a, b) => a.full - b.full)[0]
  if (first) {
    const full = until(first.full)
    return {
      text: `${first.name}: ${tr(`full in ≈ ${full} at this pace`, `bei diesem Tempo voll in ≈ ${full}`)}`,
      short: `${first.name}: ${tr(`full in ≈ ${full}`, `voll in ≈ ${full}`)}`,
      level: 'mid',
    }
  }
  const lasts = known.length < limits.length ? `${known.map(x => x.name).join(', ')}: ${tr('lasts', 'reicht')}` : tr('Lasts', 'Reicht')
  return {
    text: `${lasts} ${tr('until the reset at this pace', 'bei diesem Tempo bis zum Neustart')}`,
    short: `${lasts} ${tr('until the reset', 'bis zum Neustart')}`,
    level: 'low',
  }
}

export const LIMIT_COLOR = { low: GREEN, mid: AMBER, high: RED } as const

/** Whether the plan is being used up right now: a turn or a subagent runs, and nothing waits for the person. */
export const isUsing = (s: Status, agents: Agent[]): boolean =>
  (s.phase !== 'bereit' && s.phase !== 'freigabe') || agents.some(a => a.state === 'läuft')

const LIMIT_H = 34
export const limitsHeight = (rows: LimitRow[], forecast: Forecast | null = null): number => 36 + Math.max(1, rows.length) * LIMIT_H + (forecast ? 16 : 0)

export const limitsAlt = (rows: LimitRow[], using: boolean, forecast: Forecast | null = null): string =>
  `${tr('Usage limits', 'Nutzungslimit')}${using ? tr(', in use right now', ', wird gerade verbraucht') : ''}: ${rows.map(r => `${r.name} ${percentText(r.percent)}`).join(', ') || tr('no values yet', 'noch keine Werte')}${forecast ? `. ${forecast.text}` : ''}`

/** One bar per limit, colored by how full it is; a blue chip and a dot on each bar say that the plan is being used. */
export const limitsSvg = (W: number, rows: LimitRow[], using: boolean, forecast: Forecast | null = null): string => {
  const H = limitsHeight(rows, forecast)
  const bar = W - 2 * PAD
  const body = rows
    .map((r, i) => {
      const y = 32 + i * LIMIT_H
      const value = percentText(r.percent)
      const from = PAD + widthOf(r.name, 13) * 1.05 + 8
      const w = r.percent ? Math.max(7, (bar * Math.min(100, r.percent)) / 100) : 0
      return `${text(PAD, y + 13, r.name, { size: 13, weight: 600 })}
${text(from, y + 13, fit(r.note, 12, W - PAD - from - widthOf(value, 13) - 10), { size: 12, cls: 'm' })}
${text(W - PAD, y + 13, value, { size: 13, weight: 700, cls: r.level, end: true })}
<rect class="tr" x="${PAD}" y="${y + 19}" width="${bar}" height="${BAR}" rx="3.500"/><rect class="${r.level}" x="${PAD}" y="${y + 19}" width="${w.toFixed(1)}" height="${BAR}" rx="3.500"/>
${using && w ? `<circle class="use pulse" cx="${(PAD + w - 3.5).toFixed(1)}" cy="${y + 22.5}" r="5"/>` : ''}`
    })
    .join('')
  return svg(
    W,
    H,
    { ...LIMIT_COLOR, use: PHASE_COLOR.schreibt },
    `${slab(W, H, { top: true, bottom: true })}${cardHead(W - PAD, tr('Usage limits', 'Nutzungslimit'), '', '', 't')}
${using ? chip(W - PAD, 10, tr('in use', 'wird verbraucht'), 'use', true) : text(W - PAD, 24, tr('not in use', 'kein Verbrauch'), { size: 12, cls: 'm', end: true })}
${body || text(PAD, 50, fit(tr('Comes with the next answer.', 'Kommt mit der nächsten Antwort.'), 12, bar), { size: 12, cls: 'm' })}
${forecast ? text(PAD, H - 12, fit(widthOf(forecast.text, 12) > bar * 0.95 ? forecast.short : forecast.text, 12, bar * 0.95), { size: 12, weight: 600, cls: forecast.level }) : ''}`,
  )
}
