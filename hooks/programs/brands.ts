// The other programs whose agents the panel can show. Each has a card of its own, with its color, and Clawd in its shirt.
// The signs on the shirts are drawn here after the programs' own. Those are marks of their owners and only say which program it is.
import type { ProgramId } from '../../types'
import type { Pair } from '../draw'

/** What is printed on a shirt, one letter for each pixel in the color of `INKS`. */
export type Shirt = { cloth: string; print: string[] }
export const INKS: Record<string, string> = { w: '#ffffff', g: '#3fb27f', y: '#f2bd4b', o: '#f08a3c', r: '#e2574c', b: '#3b82f6' }

export const PROGRAMS: Record<ProgramId, { name: string; color: Pair; shirt: Shirt }> = {
  codex: {
    name: 'Codex',
    color: ['#5a52d6', '#a5a0ff'],
    shirt: { cloth: '#5a52d6', print: ['w.......', '.w......', '..w.....', '.w......', 'w...wwww'] },
  },
  hermes: {
    name: 'Hermes',
    color: ['#2472c8', '#6cb2f7'],
    shirt: { cloth: '#2472c8', print: ['w...w', 'w...w', 'wwwww', 'w...w', 'w...w'] },
  },
  antigravity: {
    name: 'Antigravity',
    color: ['#5d6470', '#ccd6df'],
    shirt: { cloth: '#f4f1ea', print: ['....gyo....', '...ggyor...', '..bbg.orb..', '.bbb...bbb.', 'bbb.....bbb'] },
  },
}
