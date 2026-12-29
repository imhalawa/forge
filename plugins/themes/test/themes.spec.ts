import { colorsOf, contrastOf, themeProblems } from '@imhalawa/forge-sdk/theme-checks'
import { expect, test } from 'bun:test'

import manifest from '../manifest.json'

const { themes } = manifest.contributes

test('the plugin adds a high contrast and a warm theme that pass the checks', () => {
  expect(themes.map(theme => theme.id)).toEqual(['contrast', 'warm'])
  expect(themes.flatMap(themeProblems)).toEqual([])
})

test('high contrast text is at 7:1 or better in both modes', () => {
  for (const mode of ['light', 'dark'] as const) {
    const colors = colorsOf(themes[0], mode)
    expect(contrastOf(colors.text, colors.sheet)).toBeGreaterThanOrEqual(7)
    expect(contrastOf(colors.quiet, colors.sheet)).toBeGreaterThanOrEqual(7)
  }
})
