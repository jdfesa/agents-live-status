import { expect, test } from 'claude-code/testing'
import { setLanguage } from '../lang'
import { roleOf } from './roles'

setLanguage('de')

test('the subject comes from the type, then the task', () => {
  expect(roleOf('Explore', 'Bugs im Code', '')).toBe('suche')
  expect(roleOf('general-purpose', 'Login-Bug fixen', '')).toBe('code')
  expect(roleOf('general-purpose', 'Übersetzung prüfen', '')).toBe('test')
  expect(roleOf('general-purpose', 'Unreal Level bauen', '')).toBe('spiel')
  expect(roleOf('general-purpose', 'Startseite gestalten: Layout und Farben', '')).toBe('design')
  expect(roleOf('general-purpose', 'Logo zeichnen', '')).toBe('grafik')
  expect(roleOf('general-purpose', 'Schrittgeräusche: Sounds aussuchen', '')).toBe('ton')
  expect(roleOf('general-purpose', 'Hallo', '')).toBe('allround')
})
