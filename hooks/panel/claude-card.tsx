// Claude's own card: the line through the task, with what is behind, who is at work, and what is to come.
import type { EngineInterface } from 'claude-code'
import { ROW_H } from '../agents/figures'
import type { Link } from '../agents/figures'
import { colorOf } from '../agents/roles'
import { stateText } from '../agents/rows'
import type { Table } from '../cells'
import { BELL_W, bellSvg, toggleChimes } from '../chime'
import { HEAD_H, PAD, hasRoom } from '../draw'
import { percentText, tr } from '../lang'
import { openWork } from './choices'
import { drawBehind, drawCrew, openNoteHeight } from './crew'
import type { Card } from './crew'
import { FOOT_H, ITEM_H, footSvg, headSvg, itemSvg, tallyHeight, tallySvg } from './pieces'
import type { View } from './view'

/** `fit` settles how many of the steps to come are listed, once the room for them is known. */
export type ClaudeCard = { height: number; fit: (steps: number) => Card }

export function claudeCard($: EngineInterface, ui: Table, W: number, view: View, isWide: boolean): ClaudeCard {
  const { Svg, Box, Button } = ui
  const { crew, work, count, title, teams, isLoud } = view
  // From three on, the steps that are done are one line, and a click lists them.
  const ticked = work.done.filter(x => x.state === 'fertig').length
  const isFolded = ticked > 2
  const through = tr(`${ticked} steps done`, `${ticked} Schritte geschafft`)
  const behind = isFolded && !isWide ? work.done.filter(x => x.state !== 'fertig') : work.done.slice(-30)
  const folded = isFolded ? 1 : 0

  const finished = work.bar.filter(x => x === 'ok').length
  const percent = work.bar.length ? percentText(Math.round((finished / work.bar.length) * 100)) : ''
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
            <Svg source={headSvg(W - BELL_W, title, percent, { note: isBeside ? count : '', isOpen: true, ...(teams.length && { color: colorOf({ role: 'chef' }) }) })} alt={isBeside ? `${title}: ${count}` : title} width={W - BELL_W} height={HEAD_H} />
            <Box>
              <Button key="chimes" label={isLoud ? tr('Turn the tone off', 'Hinweiston ausschalten') : tr('Turn the tone on', 'Hinweiston einschalten')} plain onPress={() => toggleChimes($)}>
                <Svg source={bellSvg(isLoud)} alt={isLoud ? tr('Tone on', 'Hinweiston an') : tr('Tone off', 'Hinweiston aus')} width={BELL_W} height={HEAD_H} />
              </Button>
            </Box>
          </Box>
          {tally > 0 && <Svg source={tallySvg(W, work.bar, below)} alt={count} width={W} height={tally} />}
          {isFolded && (
            <Button key="work" label={isWide ? tr('Show fewer steps', 'Weniger Schritte zeigen') : tr('Show all steps', 'Alle Schritte zeigen')} plain onPress={() => openWork($)}>
              <Svg source={itemSvg(W, { title: through, state: 'fertig', right: isWide ? tr('less', 'weniger') : W < 320 ? tr('all ›', 'alle ›') : tr('show all ›', 'alle anzeigen ›') }, linkAt(0))} alt={through} width={W} height={ITEM_H} />
            </Button>
          )}
          {drawBehind($, ui, W, view, behind, i => linkAt(folded + i))}
          {drawCrew($, ui, W, view, crew, i => linkAt(folded + behind.length + i))}
          {next.map((x, i) => (
            <Box key={`item-${x.id}`} flexDirection="column">
              <Svg source={itemSvg(W, x, linkAt(folded + behind.length + crew.length + i))} alt={`${x.title}: ${stateText(x.state)}`} width={W} height={ITEM_H} />
            </Box>
          ))}
          {more > 0 && <Svg source={itemSvg(W, { title: tr(`${more} more open`, `${more} weitere offen`), state: 'offen' }, linkAt(last))} alt={tr(`${more} more open`, `${more} weitere offen`)} width={W} height={ITEM_H} />}
          <Svg source={footSvg(W)} alt={tr('End of the list', 'Ende der Liste')} width={W} height={FOOT_H} />
        </Box>
      ),
    }
  }
  return { height, fit }
}
