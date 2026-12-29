import { expect, test } from 'bun:test'

import { modeOf, rootStyleOf, savedThemeOf, staleTheme } from '../page/src/domain/theme'

const warm = { id: 'warm', title: 'Warm', key: 'themes:warm', plugin: 'themes', light: { sheet: '#fbf6ec' } }

test('a theme that names one mode keeps the Forge values in the other', () => {
  expect(rootStyleOf(warm, 'system')['--sheet']).toBe('light-dark(#fbf6ec, #1e1f22)')
})

test('no theme follows the system with the Forge values', () => {
  const style = rootStyleOf(undefined, 'system')

  expect(style['color-scheme']).toBe('light dark')
  expect(style['--sheet']).toBe('light-dark(#ffffff, #1e1f22)')
})

test('a flipped mode wins over the system', () => {
  expect(rootStyleOf(undefined, 'dark')['color-scheme']).toBe('dark')
})

test('saved data that is not a mode or a theme gives the default', () => {
  expect(modeOf('loud')).toBe('system')
  expect(savedThemeOf('warm')).toBeUndefined()
  expect(savedThemeOf({ ...warm, light: { sheet: 'url(x)' } })).toBeUndefined()
  expect(savedThemeOf(warm)).toEqual(warm)
})

test('a theme whose plugin is off goes back to Forge', () => {
  expect(staleTheme(warm, [], [])).toEqual({ theme: undefined })
})

test('a theme waits while its plugin starts', () => {
  expect(staleTheme(warm, [], [{ id: 'themes', state: 'starting' }])).toBeUndefined()
})

test('a theme its plugin changed is taken again', () => {
  const next = { ...warm, title: 'Warmer' }

  expect(staleTheme(warm, [next], [{ id: 'themes', state: 'running' }])).toEqual({ theme: next })
  expect(staleTheme(warm, [warm], [{ id: 'themes', state: 'running' }])).toBeUndefined()
})
