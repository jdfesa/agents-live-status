// The agents' suggestions, to be picked and put in the prompt box: as a card, and as text.
import type { ElementTable, EngineInterface } from 'claude-code'
import type { Suggestion } from '../../types'
import type { Table } from '../cells'
import { HEAD_H } from '../draw'
import { tr } from '../lang'
import { discardAll, pick, takePicked } from '../suggestions'
import type { Card } from './crew'
import { FOOT_H, PILL_H, footSvg, headSvg, ideaSvg, pillSvg } from './pieces'

const TAKE_W = 160

const wordsOf = (ideas: Suggestion[]) => {
  const picked = ideas.filter(x => x.isPicked).length
  return {
    picked,
    title: tr("The agents' suggestions", 'Vorschläge der Agenten'),
    discard: tr('Discard all', 'Alle verwerfen'),
    take: tr(`${picked} into the prompt box`, `${picked} ins Eingabefeld`),
  }
}
const pickLabel = (isPicked: boolean): string => (isPicked ? tr('✓ Chosen', '✓ Gewählt') : tr('Choose', 'Auswählen'))

export function ideasCard($: EngineInterface, { Svg, Box, Button }: Table, W: number, ideas: Suggestion[]): Card | null {
  if (!ideas.length) return null
  const { picked, title, discard, take } = wordsOf(ideas)
  const offered = ideas.map(x => ({ ...x, ...ideaSvg(W, x) }))
  const left = picked ? W - TAKE_W : W
  return {
    height: HEAD_H + offered.reduce((n, x) => n + x.height, 0) + PILL_H + FOOT_H,
    draw: () => (
      <Box flexDirection="column">
        <Svg source={headSvg(W, title, picked ? `${picked} ${tr('chosen', 'gewählt')}` : '')} alt={title} width={W} height={HEAD_H} />
        {offered.map(x => (
          <Button key={`pick-${x.id}`} label={`${pickLabel(x.isPicked)}: ${x.text}`} plain onPress={() => pick($, x.id)}>
            <Svg source={x.source} alt={`${x.text} ${x.from}`} width={W} height={x.height} />
          </Button>
        ))}
        <Box flexDirection="row">
          <Box>
            <Button key="ideas-clear" label={discard} plain onPress={() => discardAll($)}>
              <Svg source={pillSvg(left, tr('Discard', 'Verwerfen'), { right: picked === 0 })} alt={discard} width={left} height={PILL_H} />
            </Button>
          </Box>
          {picked > 0 && (
            <Box>
              <Button key="ideas-take" label={take} plain onPress={() => takePicked($)}>
                <Svg source={pillSvg(TAKE_W, tr('Into the prompt', 'Ins Eingabefeld'), { isMain: true, isEnd: true, left: false })} alt={take} width={TAKE_W} height={PILL_H} />
              </Button>
            </Box>
          )}
        </Box>
        <Svg source={footSvg(W)} alt={tr('End of the suggestions', 'Ende der Vorschläge')} width={W} height={FOOT_H} />
      </Box>
    ),
  }
}

export function ideasText($: EngineInterface, { Box, Text, Button }: ElementTable, ideas: Suggestion[]) {
  if (!ideas.length) return false
  const { picked, title, discard, take } = wordsOf(ideas)
  return (
    <Box flexDirection="column" gap={1}>
      <Text weight="semibold">{title}</Text>
      {ideas.map(x => (
        <Box key={`idea-${x.id}`} flexDirection="row" gap={1} alignItems="flex-start" justifyContent="space-between">
          <Box flexDirection="column" flexShrink={1}>
            <Text wrap="wrap" weight={x.isPicked ? 'semibold' : undefined}>
              {x.text}
            </Text>
            <Text dimColor wrap="truncate-end">
              {x.from}
            </Text>
          </Box>
          <Button key={`pick-${x.id}`} label={pickLabel(x.isPicked)} onPress={() => pick($, x.id)} />
        </Box>
      ))}
      <Box flexDirection="row" gap={1} justifyContent="flex-end">
        <Button key="ideas-clear" label={discard} plain dimColor onPress={() => discardAll($)} />
        {picked > 0 && <Button key="ideas-take" label={take} variant="primary" onPress={() => takePicked($)} />}
      </Box>
    </Box>
  )
}
