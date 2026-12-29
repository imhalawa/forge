import { expect, test } from 'bun:test'

import { isBehind, nextToReview } from '../page/src/domain/review-rules'

const file = (path: string, isReviewed = false) => ({ path, state: 'changed', version: 'v', isReviewed })

test('the next file to review skips reviewed ones and wraps to the top', () => {
  const files = [file('a'), file('b'), file('c', true), file('d')]

  expect(nextToReview(files, 'b')?.path).toBe('d')
  expect(nextToReview(files, 'd')?.path).toBe('a')
  expect(nextToReview([file('a'), file('b', true)], 'a')).toBeUndefined()
})

test('a held file is behind once its lines or its version change', () => {
  const held = { diff: { files: [{ path: 'a', patch: 'one' }] }, version: 'v1' }

  expect(isBehind(held, held.diff, 'v1')).toBe(false)
  expect(isBehind(held, held.diff, 'v2')).toBe(true)
  expect(isBehind(held, { files: [{ path: 'a', patch: 'two' }] }, 'v1')).toBe(true)
  expect(isBehind(held, undefined, 'v2')).toBe(true)
  expect(isBehind(held, undefined, 'v1')).toBe(false)
  expect(isBehind(undefined, undefined, 'v1')).toBe(false)
})
