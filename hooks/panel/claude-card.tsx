// Claude's own card: the line through the task, with what is behind, who is at work, and what is to come.
import type { EngineInterface } from 'claude-code'
import { ROW_H } from '../agents/figures'
import type { Link } from '../agents/figures'
import { colorOf } from '../agents/roles'
import type { Table } from '../cells'
import { BELL_W, bellSvg, toggleChimes } from '../chime'
import { HEAD_H, PAD, hasRoom } from '../draw'
import { openWork } from './choices'
import { drawBehind, drawCrew, openNoteHeight } from './crew'
import type { Card } from './crew'
import { FOOT_H, ITEM_H, footSvg, headSvg, itemSvg, tallyHeight, tallySvg } from './pieces'
import { toned } from './tint'
import type { View } from './view'

/** `fit` settles how many of the steps to come are listed, once the room for them is known. */
export type ClaudeCard = { height: number; fit: (steps: number) => Card }

export function claudeCard($: EngineInterface, table: Table, W: number, view: View, isWide: boolean): ClaudeCard {
  const color = colorOf({ role: 'lead' })
  const ui = toned(table, color)
  const { Svg, Box, Button } = ui
  const { crew, work, count, title, teams, isLoud } = view
  // From three on, the steps that are done are one line, and a click lists them.
  const ticked = work.done.filter(x => x.state === 'done').length
  const isFolded = ticked > 2
  const through = `${ticked} steps done`
  const behind = isFolded && !isWide ? work.done.filter(x => x.state !== 'done') : work.done.slice(-30)
  const folded = isFolded ? 1 : 0

  const finished = work.bar.filter(x => x === 'ok').length
  const percent = work.bar.length ? `${Math.round((finished / work.bar.length) * 100)}%` : ''
  const isBeside = hasRoom(W - BELL_W + PAD, title, count, percent)
  const below = isBeside ? '' : count
  const tally = tallyHeight(work.bar, below)
  const height = HEAD_H + tally + (folded + behind.length) * ITEM_H + crew.length * ROW_H + FOOT_H + openNoteHeight(W, view, crew, behind)

  const fit = (steps: number): Card => {
    const next = work.next.slice(0, work.next.length > steps ? steps - 1 : steps)
    const more = work.next.length - next.length
    const comes = next.length + (more > 0 ? 1 : 0)
    const last = folded + behind.length + crew.length + comes - 1
    const linkAt = (i: number): Link => ({ up: i > 0, down: i < last })
    return {
      height: height + comes * ITEM_H,
      draw: () => (
        <Box flexDirection="column">
          <Box flexDirection="row">
            <Svg source={headSvg(W - BELL_W, title, percent, { note: isBeside ? count : '', isOpen: true, ...(teams.length && { color }) })} alt={isBeside ? `${title}: ${count}` : title} width={W - BELL_W} height={HEAD_H} />
            <Box>
              <Button key="chimes" label={isLoud ? 'Turn the tone off' : 'Turn the tone on'} plain onPress={() => toggleChimes($)}>
                <Svg source={bellSvg(isLoud)} alt={isLoud ? 'Tone on' : 'Tone off'} width={BELL_W} height={HEAD_H} />
              </Button>
            </Box>
          </Box>
          {tally > 0 && <Svg source={tallySvg(W, work.bar, below)} alt={count} width={W} height={tally} />}
          {isFolded && (
            <Button key="work" label={isWide ? 'Show fewer steps' : 'Show all steps'} plain onPress={() => openWork($)}>
              <Svg source={itemSvg(W, { title: through, state: 'done', right: isWide ? 'less' : W < 320 ? 'all ›' : 'show all ›' }, linkAt(0))} alt={through} width={W} height={ITEM_H} />
            </Button>
          )}
          {drawBehind($, ui, W, view, behind, i => linkAt(folded + i))}
          {drawCrew($, ui, W, view, crew, i => linkAt(folded + behind.length + i))}
          {next.map((x, i) => (
            <Box key={`item-${x.id}`} flexDirection="column">
              <Svg source={itemSvg(W, x, linkAt(folded + behind.length + crew.length + i))} alt={`${x.title}: ${x.state}`} width={W} height={ITEM_H} />
            </Box>
          ))}
          {more > 0 && <Svg source={itemSvg(W, { title: `${more} more open`, state: 'open' }, linkAt(last))} alt={`${more} more open`} width={W} height={ITEM_H} />}
          <Svg source={footSvg(W)} alt="End of the list" width={W} height={FOOT_H} />
        </Box>
      ),
    }
  }
  return { height, fit }
}
