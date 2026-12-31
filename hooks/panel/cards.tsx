// The panel as cards: which there are, how the room is shared among them, and in which order they stand.
import type { EngineInterface, RenderElement } from 'claude-code'
import type { CardId, ProgramId, Roadmap } from '../../types'
import type { Table } from '../cells'
import { tr } from '../lang'
import { GAP, roomOf, shareOut } from '../layout'
import { limitsAlt, limitsHeight, limitsSvg } from '../limits'
import { CARDS, SHIFT_W, arranged, shift, shiftArrows } from '../order'
import { heightOf, photoNow } from '../photo'
import { PROGRAMS } from '../programs'
import { acceptText, isWayWide, widenWay } from '../roadmap'
import { putInPrompt } from '../suggestions'
import { isWorkOpen } from './choices'
import { claudeCard } from './claude-card'
import type { Card } from './crew'
import { ideasCard } from './ideas'
import { emptyCard, photoCard } from './photo-card'
import { ITEM_H } from './pieces'
import { ASK_H, askSvg, wayAlt, wayCard } from './roadmap'
import type { Telling } from './roadmap'
import { teamCard } from './team-card'
import type { View } from './view'

/** The pane the cards are drawn in. `fixed`: its width in pixels where that is known. */
export type Place = { columns: number; rows: number | undefined; fixed?: number }

// On Windows the app keeps 16 pixels free at the left of the panel and 26 at the right, where its scroll bar shows. The
// cards reach this far into both, and stand in the middle: 12 pixels are left at either side, clear of the scroll bar.
const COLUMN = 7.55
const INTO_LEFT = 4
const INTO_RIGHT = 14

// How wide a column of the pane is depends on the system's font: about 9 pixels on a Mac, a little over 7.5 on Windows
// (measured: 51 columns are 388 pixels, 65 are 493). Drawn too wide, a card is made smaller or cut off at the right.
// Where the system is another or not known, 8 is a guess.
const widthIn = (platform: string | undefined, columns: number): number =>
  Math.max(240, platform === 'macos' ? Math.min(1600, columns * 9 - 2) : platform === 'windows' ? Math.min(1600, Math.floor(columns * COLUMN) + INTO_LEFT + INTO_RIGHT) : Math.min(720, columns * 8 - 8))

const nameOfCard = (id: CardId, view: View): string =>
  id in PROGRAMS
    ? PROGRAMS[id as ProgramId].name
    : {
        limits: tr('Usage limits', 'Nutzungslimit'),
        ask: tr('Approval', 'Abnahme'),
        agents: view.title,
        ideas: tr('Suggestions', 'Vorschläge'),
        photo: tr('Project picture', 'Projektbild'),
        way: tr('Roadmap', 'Fahrplan'),
      }[id as Exclude<CardId, ProgramId>]

const limitsCard = ({ Svg }: Table, W: number, { limits, using, forecast }: View): Card => ({
  height: limitsHeight(limits, forecast),
  draw: () => <Svg source={limitsSvg(W, limits, using, forecast)} alt={limitsAlt(limits, using, forecast)} width={W} height={limitsHeight(limits, forecast)} />,
})

function askCard($: EngineInterface, { Svg, Button }: Table, W: number, asks: NonNullable<View['asks']>): Card {
  return {
    height: ASK_H,
    draw: () => (
      <Button key="accept" label={`${asks.stretch.name}: ${tr('approve', 'abnehmen')}`} plain onPress={() => putInPrompt($, acceptText(asks))}>
        <Svg source={askSvg(W, asks)} alt={tr(`${asks.stretch.name} waits for you`, `${asks.stretch.name} wartet auf dich`)} width={W} height={ASK_H} />
      </Button>
    ),
  }
}

function wayCardOf($: EngineInterface, { Svg, Button }: Table, W: number, way: Roadmap, { source, height }: { source: string; height: number }): Card {
  return {
    height,
    draw: () => (
      <Button key="way" label={wayAlt(way)} plain onPress={() => widenWay($)}>
        <Svg source={source} alt={wayAlt(way)} width={W} height={height} />
      </Button>
    ),
  }
}

// Every card there is something for. The picture and the road map share what the others leave.
async function cardsOf($: EngineInterface, ui: Table, W: number, view: View, place: Place, hasPhotoCard: boolean): Promise<Partial<Record<CardId, Card>>> {
  const { way, asks } = view
  const picture = await photoNow($)
  const claude = claudeCard($, ui, W, view, await isWorkOpen($))
  const firm: Partial<Record<CardId, Card>> = {
    limits: limitsCard(ui, W, view),
    ...(asks && { ask: askCard($, ui, W, asks) }),
    ...Object.fromEntries(view.teams.map(team => [team.by, teamCard($, ui, W, view, team)])),
  }
  const ideas = ideasCard($, ui, W, view.ideas)
  if (ideas) firm.ideas = ideas
  if (!picture && hasPhotoCard) firm.photo = emptyCard(ui, W)

  const room = roomOf(place.rows)
  const isAll = await isWayWide($)
  const tellings: Telling[] = isAll ? ['all'] : ['list', 'flow', 'none', 'bare']
  const ways = way ? tellings.map(telling => wayCard(W, way, telling)) : []
  const full = picture ? heightOf(picture, W) : 0
  const heights = [claude.height, ...Object.values(firm).map(c => c.height)]
  const others = heights.reduce((n, x) => n + x, 0) + GAP * (heights.length - 1 + (picture ? 1 : 0) + (way ? 1 : 0))
  const least = Math.round(full * 0.6) + (ways.at(-1)?.height ?? 0)
  // Of a long plan the next steps show, as many as there is room for, two in any case; the rest is one line.
  const agents = claude.fit(Math.max(2, Math.min(10, Math.floor((room - others - least) / ITEM_H))))
  const free = room - others - (agents.height - claude.height)
  // With every step of the road map asked for it scrolls anyway: then the picture stays whole.
  const share = isAll ? { picture: full, way: 0 } : shareOut(free, full, ways.map(c => c.height))
  const told = ways[share.way]
  // A terminal's pane that is too full jumps to its end: there the picture gives way.
  const isTooFull = place.fixed !== undefined && share.picture + (told?.height ?? 0) > free
  return {
    ...firm,
    agents,
    ...(picture && { photo: photoCard($, ui, W, picture, share.picture) }),
    ...(isTooFull && { photo: undefined }),
    ...(way && told && { way: wayCardOf($, ui, W, way, told) }),
  }
}

export async function drawCards($: EngineInterface, ui: Table, view: View, place: Place): Promise<RenderElement> {
  const { Svg, Box, Button } = ui
  const { platform } = (await $.session.info().catch(() => undefined)) ?? {}
  const isWindows = platform === 'windows'
  const W = place.fixed ?? widthIn(platform, place.columns)
  // On a Mac and on Windows the picture's card always stands, with a word where there is none.
  const cards = await cardsOf($, ui, W, view, place, platform === 'macos' || isWindows)
  const shown = CARDS.filter(id => cards[id])
  const ids = await arranged($, shown)
  const labelOf = (id: CardId, by: 1 | -1): string => `${nameOfCard(id, view)}: ${by < 0 ? tr('move up', 'nach oben') : tr('move down', 'nach unten')}`
  return (
    <Box flexDirection="column" gap="sm" {...(isWindows ? { alignItems: 'center' as const, marginLeft: -INTO_LEFT / COLUMN, marginRight: -INTO_RIGHT / COLUMN } : {})}>
      {ids.map((id, i) => (
        <Box key={`card-${id}`} flexDirection="column">
          {cards[id]?.draw()}
          <Box position="absolute" right={0} top={0} flexDirection="column">
            {shiftArrows(id, cards[id]?.height ?? 0, i, ids.length).map(({ by, height, source }) => (
              <Button key={`${by < 0 ? 'up' : 'down'}-${id}`} label={labelOf(id, by)} plain onPress={() => shift($, shown, id, by)}>
                <Svg source={source} alt={labelOf(id, by)} width={SHIFT_W} height={height} />
              </Button>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
