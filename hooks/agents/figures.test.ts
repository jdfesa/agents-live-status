import { expect, test } from 'claude-code/testing'
import type { Role } from '../../types'
import { setLanguage } from '../lang'
import { rowSvg } from '../panel/pieces'
import { figureSvg } from './figures'
import { ROLE } from './roles'

setLanguage('de')

test('every figure is small enough, and holds no broken number', () => {
  for (const role of Object.keys(ROLE) as Role[])
    for (const mood of ['arbeitet', 'denkt', 'kaffee', 'fragt', 'fertig', 'fehler', 'schläft'] as const) {
      const art = figureSvg(role, mood) + rowSvg(130, { id: 'a', role, mood, name: '<b>', doing: '', note: '<b>', clock: '1 s', rest: {} })
      expect(art.length < 40_000).toBe(true)
      expect(art).not.toContain('NaN')
      expect(art).not.toContain('undefined')
      expect(art).not.toContain('<b>')
    }
})
