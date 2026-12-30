import { colorsOf, contrastOf, type Theme } from '../packages/sdk/src/theme-checks'
import { expect, test } from 'bun:test'

import contrast from './contrast/theme.json'

test('high contrast text is at 7:1 or better in both modes', () => {
  for (const mode of ['light', 'dark'] as const) {
    const colors = colorsOf(contrast as Theme, mode)
    expect(contrastOf(colors.text, colors.sheet)).toBeGreaterThanOrEqual(7)
    expect(contrastOf(colors.quiet, colors.sheet)).toBeGreaterThanOrEqual(7)
  }
})
