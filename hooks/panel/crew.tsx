// The lines of a card that name agents: those through, those at work, and what a click on one of them opens.
import type { EngineInterface, RenderChildren } from 'claude-code'
import type { Item, Row } from '../../types'
import { FIGURE_W, ROW_H, figureSvg, logoSvg } from '../agents/figures'
import type { Link } from '../agents/figures'
import { roleName } from '../agents/roles'
import { stateText } from '../agents/rows'
import type { Table } from '../cells'
import { nameOf, time } from '../draw'
import { tr } from '../lang'
import { PROGRAMS } from '../programs'
import { choose, viewAgent } from './choices'
import { ITEM_H, PILL_H, itemSvg, noteSvg, pillSvg, rowAlt, rowSvg } from './pieces'
import type { Line } from './pieces'
import { CALL_MARK, aboutOf } from './view'
import type { View } from './view'

/** A card: how high it is, and its drawing. */
export type Card = { height: number; draw: () => RenderChildren }
/** Where a line stands on the track through its card. */
export type LinkAt = (i: number) => Link

const VIEW = (): string => tr('View conversation', 'Gespräch ansehen')

const noteOf = (W: number, view: View, id: string, link: Link) => {
  const { canView, task, model, count, worktree, report, last } = aboutOf(view, id)
  const lines: Line[] = [
    { text: task, most: 8 },
    { text: [model, count, worktree].filter(Boolean).join(' · '), look: 'dim' },
    ...(report ? [{ text: report, most: 8 }] : []),
    ...last.map(
      (c): Line => ({
        text: [`${CALL_MARK[c.state][0]} ${nameOf(c.tool)}`, c.detail, c.endedAt !== undefined && time(c.endedAt - c.startedAt)].filter(Boolean).join(' · '),
        look: ({ läuft: 'now', ok: 'dim', fehler: 'bad', abgelehnt: 'wait' } as const)[c.state],
      }),
    ),
  ]
  return { ...noteSvg(W, lines, link), canView, alt: lines.map(l => l.text).join('. ') }
}

/** The height of the note that is open among these lines, if one is. */
export const openNoteHeight = (W: number, view: View, crew: Row[], behind: Item[]): number => {
  const { chosen } = view
  if (!crew.some(d => d.id === chosen) && !behind.some(x => x.agentId !== undefined && x.agentId === chosen)) return 0
  const note = noteOf(W, view, chosen, { up: true, down: true })
  return note.height + (note.canView ? PILL_H : 0)
}

function drawNote($: EngineInterface, { Svg, Box, Button }: Table, W: number, view: View, id: string, link: Link) {
  if (id !== view.chosen) return null
  const { canView, ...note } = noteOf(W, view, id, link)
  return (
    <Box flexDirection="column">
      <Svg source={note.source} alt={note.alt} width={W} height={note.height} />
      {canView && (
        <Button key={`view-${id}`} label={VIEW()} plain onPress={() => viewAgent($, id)}>
          <Svg source={pillSvg(W, VIEW(), { link })} alt={VIEW()} width={W} height={PILL_H} />
        </Button>
      )}
    </Box>
  )
}

/** What is through: the steps, and the agents, which can be clicked. */
export function drawBehind($: EngineInterface, ui: Table, W: number, view: View, behind: Item[], linkAt: LinkAt) {
  const { Svg, Box, Button } = ui
  return behind.map((x, i) => {
    const link = linkAt(i)
    const line = <Svg source={itemSvg(W, { ...x, right: x.clock }, link)} alt={`${x.title}: ${stateText(x.state)}`} width={W} height={ITEM_H} />
    const { agentId } = x
    return (
      <Box key={`item-${x.id}`} flexDirection="column">
        {agentId === undefined ? (
          line
        ) : (
          <Button key={`look-${agentId}`} label={`${x.title}: Details`} plain onPress={() => choose($, agentId)}>
            {line}
          </Button>
        )}
        {agentId === undefined ? null : drawNote($, ui, W, view, agentId, link)}
      </Box>
    )
  })
}

/** Who is at work: a figure or a logo, with the words beside it. */
export function drawCrew($: EngineInterface, ui: Table, W: number, view: View, crew: Row[], linkAt: LinkAt) {
  const { Svg, Box, Button } = ui
  const words = W - FIGURE_W
  return crew.map((d, i) => {
    const link = linkAt(i)
    return (
      <Box key={`row-${d.id}`} flexDirection="column">
        <Button key={`look-${d.id}`} label={`${d.name}: Details`} plain onPress={() => choose($, d.id)}>
          <Box flexDirection="row">
            <Svg source={d.by ? logoSvg(d.by, d.mood, link) : figureSvg(d.role, d.mood, link)} alt={d.by ? PROGRAMS[d.by].name : `Clawd, ${roleName(d.role)}`} width={FIGURE_W} height={ROW_H} />
            <Svg source={rowSvg(words, d)} alt={rowAlt(d)} width={words} height={ROW_H} />
          </Box>
        </Button>
        {drawNote($, ui, W, view, d.id, link)}
      </Box>
    )
  })
}
