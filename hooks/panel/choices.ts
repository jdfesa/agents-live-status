// What the person has clicked open in the panel.
// Whose figure is open: its details show beneath it.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import { tr } from '../lang'

const selected = atom({ plugin: 'live-status', key: 'selected' } as const, '')
// Whether the steps that are done are all listed, or only counted.
const isWorkWide = atom({ plugin: 'live-status', key: 'isWorkWide' } as const, false)

export async function chosenNow($: EngineInterface): Promise<string> {
  return read($, selected)
}
export async function choose($: EngineInterface, id: string): Promise<void> {
  await update($, selected, prev => (prev === id ? '' : id))
}

export async function isWorkOpen($: EngineInterface): Promise<boolean> {
  return read($, isWorkWide)
}
export async function openWork($: EngineInterface): Promise<void> {
  await update($, isWorkWide, prev => !prev)
}

export async function viewAgent($: EngineInterface, id: string): Promise<void> {
  const { deny } = await $.ui.view({ agentId: id })
  if (deny) $.ui.toast(tr("This agent's conversation cannot be opened here.", 'Das Gespräch dieses Agenten lässt sich hier nicht öffnen.'))
}
