import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { stylesheetProblems } from '../../../packages/core/src/plugins/stylesheet-checks'

const REVIEW_CSS = join(import.meta.dir, '..', 'page', 'src', 'styles.css')

test('the review stylesheet keeps the rules of a plugin', () => {
  expect(stylesheetProblems(readFileSync(REVIEW_CSS, 'utf8'), 'review')).toEqual([])
})

test('the diff stays its own scroller unless the window is the one that scrolls', () => {
  const css = readFileSync(REVIEW_CSS, 'utf8')
  const inNarrowPane = css.split('@container (max-width: 700px) {')[1]!.split('\n}')[0]

  expect(inNarrowPane).not.toContain('overflow')
  expect(inNarrowPane).not.toContain('height: auto')
})
