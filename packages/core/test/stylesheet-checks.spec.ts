import { expect, test } from 'bun:test'

import { stylesheetProblems } from '../src/plugins/stylesheet-checks'

test.each([
  ['.widget-a { color: #fff }', 'a colour literal'],
  ['.widget-a { color: light-dark(#dff7ff, #12283d) }', 'a colour literal'],
  ['.widget-a { font: 12px/18px var(--code) }', 'text under 13px'],
  ['.widget-a { width: 28vw }', 'a viewport unit'],
  ['.widget-a { max-height: 45dvh }', 'a viewport unit'],
  ['.bench .widget-a { gap: 8px }', 'a selector outside widget'],
  ['@media (max-width: 759px) { .file { gap: 8px } }', 'a selector outside widget'],
  ['.widgets { gap: 8px } .widget { gap: 8px }', 'a selector outside widget in ".widgets"'],
])('refuses %s', (css, problem) => {
  expect(stylesheetProblems(css, 'widget').join()).toContain(problem)
})

test('accepts tokens, prefixed selectors and media queries', () => {
  const css = '@media (max-width: 759px) { .widget-a, .widget-b:hover > p { color: var(--quiet); font-size: 13px } }'
  expect(stylesheetProblems(css, 'widget')).toEqual([])
})

test('reads a list inside a selector, and a line height after the size', () => {
  const css = '/* #fff */ .widget :is(.a, .b) { font: 700 13px/12px var(--code); background: var(--white) }'
  expect(stylesheetProblems(css, 'widget')).toEqual([])
})
