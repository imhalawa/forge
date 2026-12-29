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

test.each([
  ['code on a diff line', { 'diff-add-line': '#000000' }, 'code-keyword under 4.5:1 on diff-add-line'],
  ['a count on its patch line', { del: '#e8a0a6' }, 'del-text under 4.5:1 on del'],
  ['quiet text on a chosen row', { chosen: '#c4b0b4' }, 'quiet under 4.5:1 on chosen'],
  ['a faint rule line', { rule: '#eeeeee' }, 'rule under 3:1 on sheet'],
  ['plain code', { 'code-text': '#eeeeee' }, 'code-text under 4.5:1 on sheet'],
])('%s is checked', (_, light, reason) => {
  expect(themeProblems({ id: 't', title: 'T', light })).toContain(`theme t has ${reason} in light`)
})

test('a see-through surface is refused', () => {
  const theme = { id: 't', title: 'T', light: { sheet: '#ffffff00' } }

  expect(themeProblems(theme)).toEqual(['theme t gives sheet a see-through colour'])
})
