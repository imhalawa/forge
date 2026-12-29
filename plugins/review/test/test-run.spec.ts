import { expect, test } from 'bun:test'

import { countsOf } from '../page/src/domain/test-run'
import { reviewOf } from '../src/queries/read-review'
import { madeUpReview } from './made-up-review'
import { widget } from './made-up-thread'

test('the review shows only what the last test run did', async () => {
  const cases = [
    { name: 'old', outcome: 'failed', at: 1 },
    { name: 'adds', outcome: 'passed', at: 2 },
    { name: 'removes', outcome: 'failed', message: 'no Widget', at: 2 },
  ]
  const { reviewed } = madeUpReview({ files: [widget], tests: { at: 2, cases, isOutdated: true } })

  const { tests } = await reviewOf(reviewed)

  const failures = [{ name: 'removes', message: 'no Widget' }]
  expect(tests).toEqual({ at: 2, isOutdated: true, passed: 1, skipped: 0, failures })
  expect(countsOf(tests!)).toBe('1 failed, 1 passed')
})

test('a review without test results has none', async () => {
  const { reviewed } = madeUpReview({ files: [widget] })

  expect((await reviewOf(reviewed)).tests).toBeUndefined()
})
