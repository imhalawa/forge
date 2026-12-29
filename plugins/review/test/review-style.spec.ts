import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { stylesheetProblems } from '../../../packages/core/src/plugins/stylesheet-checks'

const REVIEW_CSS = join(import.meta.dir, '..', 'page', 'src', 'styles.css')

test('the review stylesheet keeps the rules of a plugin', () => {
  expect(stylesheetProblems(readFileSync(REVIEW_CSS, 'utf8'), 'review')).toEqual([])
})
