// The /live-status command.
import type { EngineInterface, On } from 'claude-code'
import { resetOrder } from './order'
import { PANE, isPaneShown, showPane } from './pane'

export async function addCommand($: EngineInterface): Promise<void> {
  await $.command.register({
    name: 'live-status',
    description: 'Show or hide the live status panel; reset puts the cards back in order',
    argumentHint: '[reset]',
  })
}

export const command = (on: On): void => {
  on('command.run', { command: 'live-status' }, async ($, e) => {
    if (e.args.trim().toLowerCase() === 'reset') {
      await resetOrder($)
      return { text: 'The cards are back in their first order.' }
    }
    if (e.args.trim()) return { text: 'Unknown word. Try: /live-status, or /live-status reset' }
    const isOpen = await isPaneShown($)
    if (isOpen) await $.ui.close({ id: PANE })
    else await showPane($)
    return { text: isOpen ? 'Live status hidden.' : 'Live status shown.' }
  })
}
