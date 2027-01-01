// The card of another program at work here: its name in its own color, and its agents beneath, in its shirt.
import type { EngineInterface } from 'claude-code'
import { ROW_H } from '../agents/figures'
import type { Link } from '../agents/figures'
import type { Table } from '../cells'
import { HEAD_H, hasRoom } from '../draw'
import { drawBehind, drawCrew, openNoteHeight } from './crew'
import type { Card } from './crew'
import { FOOT_H, ITEM_H, footSvg, headSvg, tallyHeight, tallySvg } from './pieces'
import { toned } from './tint'
import type { Team, View } from './view'

export function teamCard($: EngineInterface, table: Table, W: number, view: View, { name, color, crew, work, count }: Team): Card {
  const ui = toned(table, color)
  const { Svg, Box } = ui
  const behind = work.done.slice(-5)
  const isBeside = hasRoom(W, name, count, '')
  const below = isBeside ? '' : count
  const last = behind.length + crew.length - 1
  const linkAt = (i: number): Link => ({ up: i > 0, down: i < last })
  const tally = tallyHeight(work.bar, below)
  return {
    height: HEAD_H + tally + behind.length * ITEM_H + crew.length * ROW_H + FOOT_H + openNoteHeight(W, view, crew, behind),
    draw: () => (
      <Box flexDirection="column">
        <Svg source={headSvg(W, name, '', { note: isBeside ? count : '', color })} alt={isBeside ? `${name}: ${count}` : name} width={W} height={HEAD_H} />
        <Svg source={tallySvg(W, work.bar, below, color)} alt={count} width={W} height={tally} />
        {drawBehind($, ui, W, view, behind, linkAt)}
        {drawCrew($, ui, W, view, crew, i => linkAt(behind.length + i))}
        <Svg source={footSvg(W)} alt="End of the list" width={W} height={FOOT_H} />
      </Box>
    ),
  }
}
