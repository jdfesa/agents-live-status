// A card in the color of the program at work in it: a breath of it on the card, and a stripe of it down the left edge.
import type { Table } from '../cells'
import type { Pair } from '../draw'

const SHARE = 0.06
const STRIPE = 3

const mix = (base: string, tone: string): string =>
  `#${[1, 3, 5].map(i => Math.round(parseInt(base.slice(i, i + 2), 16) * (1 - SHARE) + parseInt(tone.slice(i, i + 2), 16) * SHARE).toString(16).padStart(2, '0')).join('')}`

/** The drawing of a piece of a card, tinted. Pieces that do not reach the left edge get no stripe. */
export const tinted = (source: string, tone: Pair): string => {
  // The light colors stand first, the dark ones after them.
  let isDark = 0
  return source
    .replace(/\.card\{fill:(#\w{6})\}/g, (_, base: string) => {
      const color = tone[isDark++ ? 1 : 0]
      return `.card{fill:${mix(base, color)}}.edge{fill:${color}}`
    })
    .replace(/<rect class="card" x="0" y="(\S+)" width="(\S+)" (height="\S+" rx="10"\/>)/, (_, y: string, width: string, rest: string) =>
      `<rect class="edge" x="0" y="${y}" width="24" ${rest}<rect class="card" x="${STRIPE}" y="${y}" width="${Number(width) - STRIPE}" ${rest}`)
}

/** The elements a card is drawn with, each drawing tinted. */
export const toned = (ui: Table, tone: Pair): Table => ({
  Box: ui.Box,
  Button: ui.Button,
  Svg: props => ui.Svg({ ...props, source: tinted(props.source, tone) }),
})
