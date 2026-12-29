import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { type Colors, themeProblems } from '@imhalawa/forge-sdk/theme-checks'
import { TOKENS } from '@imhalawa/forge-sdk/theme-tokens'

const CSS = join(import.meta.dir, '../../web/page/src/app.css')

test('the Forge values pass their own checks', () => {
  expect(themeProblems({ id: 'f', title: 'F' })).toEqual([])
})

test('an unknown token is named', () => {
  const light = { paper: '#ffffff' } as Colors

  expect(themeProblems({ id: 't', title: 'T', light })).toEqual(['theme t names no token paper'])
})

test('a value that is not a plain colour is refused', () => {
  const theme = { id: 't', title: 'T', light: { sheet: 'url(x)' } }

  expect(themeProblems(theme)).toEqual(['theme t gives sheet a value that is not a colour'])
})

test('unreadable text is refused', () => {
  const theme = { id: 't', title: 'T', light: { text: '#eeeeee' } }

  expect(themeProblems(theme)).toContain('theme t has text under 4.5:1 on sheet in light')
})

test('app.css and the SDK hold the same values', () => {
  const found = readFileSync(CSS, 'utf8').matchAll(/--([a-z-]+): light-dark\((#\w+), (#\w+)\)/gu)
  const values = Object.fromEntries([...found].map(([, name, light, dark]) => [name, { light, dark }]))

  expect(values).toEqual(TOKENS)
})

test('an accent too light for its white text is refused', () => {
  const theme = { id: 't', title: 'T', light: { accent: '#ffee99' } }

  expect(themeProblems(theme)).toContain('theme t has white under 4.5:1 on accent in light')
})
