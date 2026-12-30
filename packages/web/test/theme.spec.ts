import { expect, test } from 'bun:test'

import { modeOf, problemAfter, rootStyleOf, savedThemeOf, staleTheme } from '../page/src/domain/theme'

const warm = { id: 'warm', name: 'Warm', light: { sheet: '#fbf6ec' } }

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

test('a removed theme goes back to Forge', () => {
  expect(staleTheme(warm, [])).toEqual({ theme: undefined })
})

test('a theme stays while the list is not read yet', () => {
  expect(staleTheme(warm, undefined)).toBeUndefined()
})

test('a changed theme is taken again', () => {
  const next = { ...warm, name: 'Warmer' }

  expect(staleTheme(warm, [next])).toEqual({ theme: next })
  expect(staleTheme(warm, [warm])).toBeUndefined()
})

test('a saved theme with a mode that is not a set of colours gives the default', () => {
  expect(savedThemeOf({ ...warm, light: null })).toBeUndefined()
  expect(savedThemeOf({ ...warm, dark: 'black' })).toBeUndefined()
})

test('a theme that cannot be read keeps the chosen one', () => {
  expect(staleTheme(warm, [{ id: 'warm', name: 'warm', problem: 'theme.json is not valid JSON.' }])).toBeUndefined()
})

test('a failed change to the themes gives its message, a good one reloads', async () => {
  let reloads = 0
  const reload = async () => { reloads += 1 }

  expect(await problemAfter(async () => { throw new Error('No.') }, reload)).toBe('No.')
  expect(await problemAfter(async () => undefined, reload)).toBeUndefined()
  expect(reloads).toBe(1)
})

test('the kept colours are set before the page code runs', async () => {
  const html = await Bun.file(new URL('../page/src/index.html', import.meta.url)).text()
  const script = html.match(/<script>(.*?)<\/script>/su)![1]!
  const set: [string, string][] = []
  const run = (kept: string | null) => new Function('localStorage', 'document', script)(
    { getItem: () => kept },
    { documentElement: { style: { setProperty: (name: string, value: string) => set.push([name, value]) } } },
  )

  run('{"color-scheme":"dark"}')
  run('{')
  run(null)

  expect(set).toEqual([['color-scheme', 'dark']])
})
