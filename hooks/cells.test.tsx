import { expect, test } from 'claude-code/testing'
import { still } from './cells'
import { ticking } from './draw'

test('a still drawing is dark, and shows of a running clock its first second', () => {
  const s = still(`<style>.t{fill:#000}@media (prefers-color-scheme:dark){.t{fill:#fff}.s{fill:#eee}}.x{y:1}</style>${ticking(0, 0, 5000, {})}`)
  expect(s).toContain('.t{fill:#000}.t{fill:#fff}.s{fill:#eee}.x{y:1}')
  expect(s).not.toContain('@media')
  expect(s).toContain('.k0{opacity:1}')
})
