import { expect, test } from 'bun:test'

import { allOf, placed, stepped } from '../page/src/domain/arrangement'

test('a new widget goes to the end, and one that is off keeps its place', () => {
  expect(allOf(['b', 'a'], ['a', 'b', 'c'])).toEqual(['b', 'a', 'c'])
  expect(stepped(['a', 'off', 'c'], ['a', 'c'], 'c', -1)).toEqual(['c', 'a', 'off'])
})

test('moves one place among those shown, and not past an end', () => {
  expect(stepped(['a', 'b', 'c'], ['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  expect(stepped(['a', 'b'], ['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
  expect(placed(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b'])
})
