import { expect, test } from 'bun:test'

import { isShownFolded, sidesOf } from '../page/src/domain/diff-sides'

const PATCH = [
  '@@ -1,9 +1,9 @@', ' one', '-two', '+TWO', ' three', ' four', ' five', ' six', ' seven', ' eight', ' nine', '',
].join('\n')

test('rebuilds both versions of a file from its whole diff', () => {
  const sides = sidesOf(PATCH)

  expect(sides.original.split('\n').slice(0, 3)).toEqual(['one', 'two', 'three'])
  expect(sides.modified.split('\n').slice(0, 3)).toEqual(['one', 'TWO', 'three'])
})

test('knows which lines stay visible while unchanged code is folded', () => {
  expect(isShownFolded(sidesOf(PATCH), 'new', 5)).toBe(true)
  expect(isShownFolded(sidesOf(PATCH), 'new', 9)).toBe(false)
})
