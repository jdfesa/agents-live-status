// The panel's drawing: as cards where the surface can show them, else as text.
import { read } from 'claude-code'
import type { On, RenderElement } from 'claude-code'
import { canvasOf, drawsPictures } from '../cells'
import { drewText } from '../clock'
import { PANE } from '../pane'
import { drawCards } from './cards'
import { drawText } from './text'
import { viewOf } from './view'

export const panel = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box } = ui
    // However many are at work, all are listed: in a terminal the wheel moves what does not fit, elsewhere the app does.
    const scrolling = (tree: RenderElement): RenderElement =>
      e.surface === 'terminal' ? <Box flexDirection="column"><Box flexDirection="column" overflowY="scroll">{tree}</Box></Box> : tree
    // A terminal that shows pictures gets the app's cards. There a clock goes on in steps, since each is a drawing of its own.
    const cell = await read($, { plugin: 'engine', key: 'cellPixels' } as const)
    const canvas = e.surface === 'terminal' && (await drawsPictures($)) ? canvasOf($, $.ui.resolve(e), e.props.bodyColumns || 40, cell) : null
    const view = await viewOf($, canvas ? 5000 : 1)
    if (e.surface !== 'desktop') drewText(view.clock)

    const app = canvas ?? (e.surface === 'desktop' && 'Svg' in ui ? ui : null)
    if (app) {
      const cards = await drawCards($, app, view, { columns: e.props.bodyColumns || 40, rows: e.props.scroll?.bodyRows, ...(canvas && { fixed: canvas.width }) })
      const drawn = canvas ? await canvas.paint(cards) : cards
      if (drawn) return scrolling(drawn)
    }
    return scrolling(drawText($, ui, view))
  })
}
