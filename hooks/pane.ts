// The panel's place beside the conversation: when it opens by itself, and whether it is to be seen.
import type { EngineInterface } from 'claude-code'
import { tr } from './lang'

export const PANE = 'live-status'

// Not kept in the session's state: a reload is to bring the panel back.
let hasOpened = false
export const mayOpenAgain = (): void => {
  hasOpened = false
}

// Whether a pane has room beside the conversation in this terminal; else it would stand above the prompt.
let isRoomBeside = false
export const noteRoom = (isBeside: boolean): void => {
  isRoomBeside = isBeside
}

export async function showPane($: EngineInterface): Promise<{ isPlaced: boolean }> {
  return $.ui.open({ id: PANE, title: tr('Live status', 'Live-Status') })
}

// Opens the panel by itself once a session, and once more after each reload. A session can start before its window is
// there, so this is tried again until one shows it; closed by the person, it stays closed.
export async function openOnce($: EngineInterface): Promise<void> {
  if (hasOpened) return
  // Set before the first wait: a load and a turn can ask at the same moment.
  hasOpened = true
  try {
    if ((await $.ui.panes()).some(p => p.id === PANE)) return
    hasOpened = (await showPane($)).isPlaced
  } catch {
    // No window yet: the next attach or turn tries again.
    hasOpened = false
  }
}

/** Whether the panel is to be seen: opened unasked, it waits undrawn where a terminal is too narrow for it. */
export async function isPaneShown($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some(p => p.id === PANE && p.isPlaced)
}

/** Opened unasked, the panel waits undrawn in a terminal of less than 144 columns; with the person's own message it may show. */
export async function showWaitingPane($: EngineInterface): Promise<void> {
  if (isRoomBeside && (await $.ui.panes()).some(p => p.id === PANE && !p.isPlaced)) await showPane($)
}
