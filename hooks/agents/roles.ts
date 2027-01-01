// What an agent is: the subject it works on, with its name and its color.
import type { Agent, Role, Row } from '../../types'
import type { Pair } from '../draw'
import { PROGRAMS } from '../programs/brands'

export const ROLE: Record<Role, { name: string; color: Pair }> = {
  lead: { name: 'Claude · Project lead', color: ['#c4572f', '#f0906b'] },
  research: { name: 'Researcher', color: ['#12806f', '#58c9b6'] },
  code: { name: 'Programmer', color: ['#2472c8', '#74b3f2'] },
  test: { name: 'Tester', color: ['#1f8a5b', '#5fcb98'] },
  plan: { name: 'Planner', color: ['#a36500', '#f2bc4b'] },
  design: { name: 'Designer', color: ['#a8437f', '#ec92c5'] },
  graphics: { name: 'Graphic artist', color: ['#66770f', '#c3d45a'] },
  sound: { name: 'Sound engineer', color: ['#94551a', '#e0a56a'] },
  text: { name: 'Writer', color: ['#6a5fd8', '#aba4ff'] },
  data: { name: 'Data analyst', color: ['#1b7fa6', '#66c3e6'] },
  game: { name: 'Game developer', color: ['#8a3fc4', '#cf9cf5'] },
  tech: { name: 'Technician', color: ['#5d6470', '#aab2bf'] },
  general: { name: 'Assistant', color: ['#c4572f', '#f0906b'] },
}
export const roleName = (role: Role): string => ROLE[role].name
export const colorOf = ({ by, role }: Pick<Row, 'by' | 'role'>): Pair => (by ? PROGRAMS[by] : ROLE[role]).color

const at = (words: string): RegExp => new RegExp(`(?<!\\p{L})(?:${words})`, 'giu')
const WORDS: [Role, RegExp][] = [
  ['game', at('game|unreal|blueprint|unity|godot|roblox|npc')],
  ['graphics', at('graphic|logo|icon|svg|illustr|textur|sprite|photo|draw|picture|image')],
  ['sound', at('audio|sound|music')],
  ['design', at('design|ui\\b|ux\\b|css|layout|colou?r|animation|styl|frontend')],
  ['test', at('test|review|verif|audit|check|valid|security|quality')],
  ['plan', at('plan|architect|concept|strateg|roadmap')],
  ['data', at('data\\b|csv|excel|sql|statisti|chart|diagram|table')],
  ['text', at('docs?\\b|document|readme|text|translat|summar|article|changelog')],
  ['tech', at('deploy|server|install|build|docker|git\\b|setup|config|pipeline|hook')],
  ['research', at('search|find|research|explor|web|fetch|read\\b|investigat')],
  ['code', at('implement|refactor|code|bug|fix|feature|function|programm|script|api\\b|modul')],
]
const TYPES: Record<string, Role> = {
  Explore: 'research',
  'web-fetch': 'research',
  'claude-code-guide': 'research',
  Plan: 'plan',
  'statusline-setup': 'tech',
}

/** The subject of an agent: its type where that says it, else the words of its task, the short title counting most. */
export const roleOf = (type: string, description: string, prompt: string): Role => {
  const known = TYPES[type]
  if (known) return known
  const start = prompt.slice(0, 800)
  let best: Role = 'general'
  let most = 0
  for (const [role, words] of WORDS) {
    const score = (`${type} ${description}`.match(words)?.length ?? 0) * 4 + Math.min(3, start.match(words)?.length ?? 0)
    if (score > most) [best, most] = [role, score]
  }
  return best
}

/** What an agent is called: its trade, with a number from the second of a kind on. One of another program has that program's name before it. */
export const nameOfAgent = (a: Agent): string =>
  a.by ? `${PROGRAMS[a.by].name} · ${roleName(a.role ?? 'general')}` : `${roleName(a.role ?? 'general')}${(a.nr ?? 1) > 1 ? ` ${a.nr}` : ''}`

/** The next free number for an agent of this trade in the current task. */
export const nextNr = (agents: Agent[], { id, role }: Pick<Agent, 'id' | 'role'>): number =>
  Math.max(0, ...agents.filter(a => a.id !== id && !a.isPast && a.role === role).map(a => a.nr ?? 1)) + 1
