// The /live-status command.
import type { EngineInterface, On } from 'claude-code'
import { chooseLanguage, tr } from './lang'
import { resetOrder } from './order'
import { PANE, isPaneShown, showPane } from './pane'

export async function addCommand($: EngineInterface): Promise<void> {
  await $.command.register({
    name: 'live-status',
    description: tr('Show or hide the live status panel; en, de or auto sets its language, reset puts the cards back in order', 'Live-Status-Panel ein- oder ausblenden; en, de oder auto stellt die Sprache ein, reset die Reihenfolge der Karten zurück'),
    argumentHint: '[en|de|auto|reset]',
  })
}

export const command = (on: On): void => {
  on('command.run', { command: 'live-status' }, async ($, e) => {
    if (e.args.trim().toLowerCase() === 'reset') {
      await resetOrder($)
      return { text: tr('The cards are back in their first order.', 'Die Karten stehen wieder in der ursprünglichen Reihenfolge.') }
    }
    if (e.args.trim())
      return {
        text: (await chooseLanguage($, e.args))
          ? tr('The live status panel speaks English.', 'Das Live-Status-Panel spricht Deutsch.')
          : tr('Unknown language. Try: /live-status en, /live-status de, /live-status auto or /live-status reset', 'Unbekannte Sprache. Möglich sind: /live-status en, /live-status de, /live-status auto oder /live-status reset'),
      }
    const isOpen = await isPaneShown($)
    if (isOpen) await $.ui.close({ id: PANE })
    else await showPane($)
    return { text: isOpen ? tr('Live status hidden.', 'Live-Status ausgeblendet.') : tr('Live status shown.', 'Live-Status eingeblendet.') }
  })
}
