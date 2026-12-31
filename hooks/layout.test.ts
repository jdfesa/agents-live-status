import { expect, test } from 'claude-code/testing'
import { shareOut } from './layout'

test('the picture is cut only where room is short, with a road map or without', () => {
  expect(shareOut(500, 300, [])).toEqual({ picture: 300, way: 0 })
  expect(shareOut(200, 300, [])).toEqual({ picture: 200, way: 0 })
  expect(shareOut(100, 300, [])).toEqual({ picture: 180, way: 0 })
  expect(shareOut(500, 300, [250, 180, 60])).toEqual({ picture: 300, way: 1 })
})
