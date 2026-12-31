// The project's newest picture, with an arrow at either side where there are others.
import type { EngineInterface } from 'claude-code'
import type { Table } from '../cells'
import { tr } from '../lang'
import { ARROW_W, EMPTY_H, arrowSvg, emptySvg, leaf, openPhoto, photoSvg } from '../photo'
import type { Shown } from '../photo'
import { fileName } from '../words'
import type { Card } from './crew'

export function photoCard($: EngineInterface, { Svg, Box, Button }: Table, W: number, picture: Shown, H: number): Card {
  const which = picture.count > 1 ? `. ${tr(`Picture ${picture.index + 1} of ${picture.count}`, `Bild ${picture.index + 1} von ${picture.count}`)}` : ''
  return {
    height: H,
    draw: () => (
      <Box flexDirection="column">
        <Button key="photo-open" label={tr('Open the picture in full size', 'Bild groß öffnen')} plain onPress={() => openPhoto($, picture.path)}>
          <Svg source={photoSvg(picture, W, H)} alt={`${tr('Project picture', 'Projektbild')}: ${fileName(picture.path)}${which}`} width={W} height={H} />
        </Button>
        {picture.index > 0 && (
          <Box position="absolute" left={0} top={0}>
            <Button key="photo-newer" label={tr('Newer picture', 'Neueres Bild')} plain onPress={() => leaf($, -1)}>
              <Svg source={arrowSvg(-1, H)} alt={tr('Newer picture', 'Neueres Bild')} width={ARROW_W} height={H} />
            </Button>
          </Box>
        )}
        {picture.index < picture.count - 1 && (
          <Box position="absolute" right={0} top={0}>
            <Button key="photo-older" label={tr('Older picture', 'Älteres Bild')} plain onPress={() => leaf($, 1)}>
              <Svg source={arrowSvg(1, H)} alt={tr('Older picture', 'Älteres Bild')} width={ARROW_W} height={H} />
            </Button>
          </Box>
        )}
      </Box>
    ),
  }
}

/** The card where no picture was found, with a word instead. */
export const emptyCard = ({ Svg }: Table, W: number): Card => ({
  height: EMPTY_H,
  draw: () => <Svg source={emptySvg(W)} alt={tr('Project picture: none found yet', 'Projektbild: noch keines gefunden')} width={W} height={EMPTY_H} />,
})
