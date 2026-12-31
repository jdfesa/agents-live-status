// What an agent is: the subject it works on, with its name and its color.
import type { Agent, Role, Row } from '../../types'
import type { Pair } from '../draw'
import { tr } from '../lang'
import type { Both } from '../lang'
import { PROGRAMS } from '../programs'

export const ROLE: Record<Role, { name: Both; color: Pair }> = {
  chef: { name: ['Claude · Project lead', 'Claude · Projektleiter'], color: ['#c4572f', '#f0906b'] },
  suche: { name: ['Researcher', 'Rechercheur'], color: ['#12806f', '#58c9b6'] },
  code: { name: ['Programmer', 'Programmierer'], color: ['#2472c8', '#74b3f2'] },
  test: { name: ['Tester', 'Tester'], color: ['#1f8a5b', '#5fcb98'] },
  plan: { name: ['Planner', 'Planer'], color: ['#a36500', '#f2bc4b'] },
  design: { name: ['Designer', 'Designer'], color: ['#a8437f', '#ec92c5'] },
  grafik: { name: ['Graphic artist', 'Grafiker'], color: ['#66770f', '#c3d45a'] },
  ton: { name: ['Sound engineer', 'Tontechniker'], color: ['#94551a', '#e0a56a'] },
  text: { name: ['Writer', 'Texter'], color: ['#6a5fd8', '#aba4ff'] },
  daten: { name: ['Data analyst', 'Datenanalyst'], color: ['#1b7fa6', '#66c3e6'] },
  spiel: { name: ['Game developer', 'Spieleentwickler'], color: ['#8a3fc4', '#cf9cf5'] },
  technik: { name: ['Technician', 'Techniker'], color: ['#5d6470', '#aab2bf'] },
  allround: { name: ['Assistant', 'Assistent'], color: ['#c4572f', '#f0906b'] },
}
export const roleName = (role: Role): string => tr(...ROLE[role].name)
export const colorOf = ({ by, role }: Pick<Row, 'by' | 'role'>): Pair => (by ? PROGRAMS[by] : ROLE[role]).color

const at = (words: string): RegExp => new RegExp(`(?<!\\p{L})(?:${words})`, 'giu')
const WORDS: [Role, RegExp][] = [
  ['spiel', at('game|spiel|unreal|blueprint|unity|godot|roblox|gameplay|npc')],
  ['grafik', at('grafik|graphic|logo|icon|svg|illustr|zeichn|textur|sprite|foto|draw|picture|bild(?!schirm)|image')],
  ['ton', at('ton\\b|töne|audio|sound|musik|music|klang|klänge|geräusch|sprachaufnahme')],
  ['design', at('design|ui\\b|ux\\b|css|layout|farb|colou?r|animation|styl|oberfläche|frontend')],
  ['test', at('test|review|prüf|verif|audit|check|valid|sicherheit|security|qualität')],
  ['plan', at('plan|architek|konzept|strateg|roadmap')],
  ['daten', at('daten|data\\b|csv|excel|sql|statisti|auswert|chart|diagramm|tabelle|table')],
  ['text', at('doku|docs?\\b|readme|text|übersetz|translat|bericht|zusammenfass|summar|artikel|changelog')],
  ['technik', at('deploy|server|install|build|docker|git\\b|setup|konfig|config|pipeline|hook')],
  ['suche', at('such|search|find|recherch|research|explor|web|fetch|quelle|lies|read\\b|untersuch|investigat')],
  ['code', at('implement|refactor|code|bug|fix|feature|funktion|function|programmier|skript|script|api\\b|modul')],
]
const TYPES: Record<string, Role> = {
  Explore: 'suche',
  'web-fetch': 'suche',
  'claude-code-guide': 'suche',
  Plan: 'plan',
  'statusline-setup': 'technik',
}

/** The subject of an agent: its type where that says it, else the words of its task, the short title counting most. */
export const roleOf = (type: string, description: string, prompt: string): Role => {
  const known = TYPES[type]
  if (known) return known
  const start = prompt.slice(0, 800)
  let best: Role = 'allround'
  let most = 0
  for (const [role, words] of WORDS) {
    const score = (`${type} ${description}`.match(words)?.length ?? 0) * 4 + Math.min(3, start.match(words)?.length ?? 0)
    if (score > most) [best, most] = [role, score]
  }
  return best
}

/** What an agent is called: its trade, with a number from the second of a kind on. One of another program goes by its task. */
export const nameOfAgent = (a: Agent): string =>
  a.by ? a.description || PROGRAMS[a.by].name : `${roleName(a.role ?? 'allround')}${(a.nr ?? 1) > 1 ? ` ${a.nr}` : ''}`

/** The next free number for an agent of this trade in the current task. */
export const nextNr = (agents: Agent[], { id, role }: Pick<Agent, 'id' | 'role'>): number =>
  Math.max(0, ...agents.filter(a => a.id !== id && !a.isPast && a.role === role).map(a => a.nr ?? 1)) + 1
