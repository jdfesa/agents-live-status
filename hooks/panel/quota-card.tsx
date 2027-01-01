// The card at the end of the panel: what is left of the plans of the other programs, whether they are at work or not.
import type { ElementTable } from 'claude-code'
import type { Table } from '../cells'
import { BAR, HEAD_H, PAD, cardHead, fit, slab, svg, text, widthOf } from '../draw'
import type { Pair } from '../draw'
import { LIMIT_COLOR } from '../limits'
import type { LimitRow } from '../limits'
import { PROGRAMS } from '../programs/brands'
import type { Card } from './crew'
import type { View } from './view'

const TITLE = 'Left in other tools'
const PLAN_H = 48
const BETWEEN = 16

const heightOf = (plans: View['quotas']): number => HEAD_H + plans.length * PLAN_H + 2
const leftOf = (l: LimitRow): number => Math.max(0, 100 - l.percent)
const altOf = (plans: View['quotas']): string => `${TITLE}: ${plans.map(p => `${p.name} ${p.limits.map(l => `${l.name} ${leftOf(l)}%`).join(', ')}`).join('. ')}`

/** Each plan is a name with its limits side by side; a bar is as long as what is left. */
export const quotaSvg = (W: number, plans: View['quotas']): string => {
  const colors: Record<string, Pair> = { ...LIMIT_COLOR }
  const body = plans.map((plan, i) => {
    const y = HEAD_H + i * PLAN_H
    colors[plan.by] = PROGRAMS[plan.by].color
    const w = (W - 2 * PAD - BETWEEN * (plan.limits.length - 1)) / plan.limits.length
    const cells = plan.limits.map((l, j) => {
      const x = PAD + j * (w + BETWEEN)
      const left = `${leftOf(l)}%`
      const from = widthOf(l.name, 12) + 7
      const room = w - from - widthOf(left, 12.5) * 1.08 - 8
      // The day it starts anew, whole or not at all.
      const note = [l.note, l.note.replace('resets ', '')].find(s => widthOf(s, 11.5) <= room) ?? ''
      return `${text(x, y + 29, l.name, { size: 12, cls: 's' })}${text(x + from, y + 29, note, { size: 11.5, cls: 'm' })}${text(x + w, y + 29, left, { size: 12.5, weight: 600, cls: l.level, end: true })}
<rect class="tr" x="${x.toFixed(1)}" y="${y + 35}" width="${w.toFixed(1)}" height="${BAR}" rx="2.500"/>${leftOf(l) ? `<rect class="${l.level}" x="${x.toFixed(1)}" y="${y + 35}" width="${Math.max(BAR, (w * leftOf(l)) / 100).toFixed(1)}" height="${BAR}" rx="2.500"/>` : ''}`
    })
    const program = PROGRAMS[plan.by].name
    const inside = plan.name === program ? '' : `in ${program}`
    return `${text(PAD, y + 12, fit(plan.name, 13, W - 2 * PAD), { size: 13, weight: 600, cls: plan.by })}${text(PAD + widthOf(plan.name, 13) * 1.05 + 7, y + 12, inside, { size: 11.5, cls: 'm' })}${cells.join('')}`
  })
  const H = heightOf(plans)
  return svg(W, H, colors, `${slab(W, H, { top: true, bottom: true })}${cardHead(W - PAD, TITLE, '', '', 't')}${body.join('')}`)
}

export const quotaCard = ({ Svg }: Table, W: number, { quotas }: View): Card => ({
  height: heightOf(quotas),
  draw: () => <Svg source={quotaSvg(W, quotas)} alt={altOf(quotas)} width={W} height={heightOf(quotas)} />,
})

export const quotaText = ({ Box, Text }: ElementTable, { quotas }: View) =>
  quotas.length === 0 ? null : (
    <Box flexDirection="column">
      <Text weight="semibold">{TITLE}</Text>
      {quotas.map(p => (
        <Text key={`quota-${p.by}-${p.name}`} wrap="truncate-end">
          <Text color={PROGRAMS[p.by].color[1]}>{p.name}</Text>
          {p.limits.map(l => (
            <Text key={l.name}>
              {' · '}{l.name} <Text weight="semibold" color={LIMIT_COLOR[l.level][1]}>{`${leftOf(l)}%`}</Text>
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  )
