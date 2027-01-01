import { expect, test } from 'claude-code/testing'
import type { Role } from '../../types'
import { rowSvg } from '../panel/pieces'
import { PROGRAMS } from '../programs/brands'
import { figureSvg } from './figures'
import { ROLE } from './roles'

test('every figure is small enough, and holds no broken number', () => {
  for (const role of Object.keys(ROLE) as Role[])
    for (const mood of ['working', 'thinking', 'coffee', 'asking', 'done', 'failed', 'asleep'] as const) {
      const art = figureSvg(role, mood) + figureSvg(role, mood, undefined, 'antigravity') + rowSvg(130, { id: 'a', role, mood, name: '<b>', doing: '', note: '<b>', clock: '1 s', rest: {} })
      expect(art.length < 60_000).toBe(true)
      expect(art).not.toContain('NaN')
      expect(art).not.toContain('undefined')
      expect(art).not.toContain('<b>')
    }
})

test('the agents of another program are Clawds too, in its shirt', () => {
  for (const by of ['codex', 'hermes', 'antigravity'] as const) {
    const { cloth } = PROGRAMS[by].shirt
    expect(figureSvg('test', 'working', undefined, by)).toContain(`height="5.5" fill="${cloth}"`)
    expect(figureSvg('test', 'working')).not.toContain(`height="5.5" fill="${cloth}"`)
  }
})
