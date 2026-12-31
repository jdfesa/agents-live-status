import { expect, test } from 'claude-code/testing'
import { REDRAW, ticking } from './draw'
import { setLanguage } from './lang'

setLanguage('de')

test('a running clock carries its own next seconds, past the next redraw, and turns them at the right moment', () => {
  const art = ticking(0, 0, 57_200, {}, clock => `vor ${clock}`)
  const said = [...art.matchAll(/>vor ([^<]+)</g)].map(m => m[1])
  expect(said.slice(0, 5)).toEqual(['57 s', '58 s', '59 s', '1:00', '1:01'])
  expect(said.length * 1000).toBeGreaterThan(REDRAW + 2000)
  // 57.2 s is drawn as 57 until 57.5.
  expect(art).toContain('.k0{animation:tk 300ms linear 0ms}.k1{animation:tk 1000ms linear 300ms}.k2{animation:tk 1000ms linear 1300ms}')
})
