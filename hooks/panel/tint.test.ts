import { expect, test } from 'claude-code/testing'
import { CLAY, slab, svg } from '../draw'
import { tinted } from './tint'

test('a card takes on the color of its program, in light and in dark, with a stripe where it begins', () => {
  const plain = svg(200, 40, {}, slab(200, 40, { top: true }))
  const drawn = tinted(plain, CLAY)
  const cards = [...drawn.matchAll(/\.card\{fill:(#\w{6})\}\.edge\{fill:(#\w{6})\}/g)]
  expect(cards.map(m => m[2])).toEqual([...CLAY])
  for (const [, card] of cards) expect(plain).not.toContain(card!)
  expect(drawn).toContain('<rect class="edge" x="0" y="0" width="24" height="52" rx="10"/><rect class="card" x="3" y="0" width="197" height="52" rx="10"/>')
  // What stands at the right of a figure is no beginning.
  expect(tinted(svg(200, 40, {}, slab(200, 40, { left: false })), CLAY)).not.toContain('class="edge"')
})
