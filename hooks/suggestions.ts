// The next steps the agents propose: collected from their answers, picked by the person, and put in the prompt box.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Agent, Suggestion } from '../types'
import { suggestionsIn } from './agents/progress'
import { nameOfAgent } from './agents/roles'
import { tr } from './lang'
import { isPaneShown } from './pane'
import { short } from './words'

const suggestions = atom({ plugin: 'live-status', key: 'suggestions' } as const, [])

export async function suggestionsNow($: EngineInterface): Promise<Suggestion[]> {
  return read($, suggestions)
}

export async function collect($: EngineInterface, agent: Agent, answer: string): Promise<void> {
  const known = await read($, suggestions)
  const fresh: Suggestion[] = suggestionsIn(answer)
    .map(s => short(s, 400))
    .filter((s, i, all) => all.indexOf(s) === i && !known.some(k => k.text === s))
    .map((s, i) => ({ id: `${agent.id}-${agent.startedAt}-${i}`, text: s, from: `${nameOfAgent(agent)} · ${agent.description}`, role: agent.role ?? 'allround', isPicked: false }))
  if (!fresh.length) return
  await update($, suggestions, list => [...list, ...fresh].slice(-12))
  if (!(await isPaneShown($))) $.ui.toast(
    tr(
      `${fresh.length === 1 ? 'A suggestion' : `${fresh.length} suggestions`} from ${nameOfAgent(agent)}: /live-status shows them.`,
      `${fresh.length === 1 ? 'Ein Vorschlag' : `${fresh.length} Vorschläge`} von ${nameOfAgent(agent)}: /live-status zeigt sie.`,
    ),
  )
}

export async function pick($: EngineInterface, id: string): Promise<void> {
  await update($, suggestions, list => list.map(x => (x.id === id ? { ...x, isPicked: !x.isPicked } : x)))
}

export async function discardAll($: EngineInterface): Promise<void> {
  await update($, suggestions, () => [])
}

// Puts text in the prompt box, beneath what stands there: the person reads it once more, and sends it.
export async function putInPrompt($: EngineInterface, ask: string, note = ''): Promise<boolean> {
  const { text: draft } = await $.prompt.read()
  if (draft.includes(ask)) return true
  const { isFilled } = await $.prompt.fill({ text: draft.trim() ? `\n\n${ask}` : ask, mode: draft.trim() ? 'append' : 'replace' })
  if (!isFilled) $.ui.toast(`${tr('The prompt box cannot be reached right now.', 'Das Eingabefeld ist gerade nicht erreichbar.')}${note}`)
  return isFilled
}

// Puts the picked suggestions in the prompt box: the person reads them once more, and sends them.
export async function takePicked($: EngineInterface): Promise<void> {
  const picked = (await read($, suggestions)).filter(s => s.isPicked)
  if (!picked.length) return
  const ask =
    picked.length === 1
      ? `${tr('Please carry out this suggestion:', 'Bitte setze diesen Vorschlag um:')} ${picked[0]!.text}`
      : `${tr('Please carry out these suggestions:', 'Bitte setze diese Vorschläge um:')}\n${picked.map(s => `- ${s.text}`).join('\n')}`
  if (!(await putInPrompt($, ask, tr(' Your choice stays.', ' Deine Auswahl bleibt stehen.')))) return
  const taken = new Set(picked.map(s => s.id))
  await update($, suggestions, list => list.filter(s => !taken.has(s.id)))
}
