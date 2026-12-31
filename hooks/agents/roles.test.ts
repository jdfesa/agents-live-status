import { expect, test } from 'claude-code/testing'
import { roleOf } from './roles'

test('the subject comes from the type, then the task', () => {
  expect(roleOf('Explore', 'Bugs in the code', '')).toBe('research')
  expect(roleOf('general-purpose', 'Fix the login bug', '')).toBe('code')
  expect(roleOf('general-purpose', 'Check the translation', '')).toBe('test')
  expect(roleOf('general-purpose', 'Build an Unreal level', '')).toBe('game')
  expect(roleOf('general-purpose', 'Shape the start page: layout and colors', '')).toBe('design')
  expect(roleOf('general-purpose', 'Draw a logo', '')).toBe('graphics')
  expect(roleOf('general-purpose', 'Footsteps: pick the sounds', '')).toBe('sound')
  expect(roleOf('general-purpose', 'Hello', '')).toBe('general')
})
