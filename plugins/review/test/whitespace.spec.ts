import { expect, test } from 'bun:test'

import { isOnlySpacing } from '../page/src/domain/diff-sides'

test('knows a change that only adds or removes space at the ends of lines', () => {
  expect(isOnlySpacing({ original: 'a\n  b', modified: '    a\nb  ' })).toBe(true)
  expect(isOnlySpacing({ original: 'a b', modified: 'a  b' })).toBe(false)
  expect(isOnlySpacing({ original: 'a', modified: 'a\n' })).toBe(false)
  expect(isOnlySpacing({ original: 'a', modified: 'a' })).toBe(false)
})
