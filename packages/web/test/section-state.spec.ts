import { expect, test } from 'bun:test'

import { arranged, moved, resized } from '../page/src/domain/section-state'

test('arranges sections as kept, new ones at the end', () => {
  const state = { order: ['c', 'gone', 'a'], hidden: ['a'], collapsed: [], sizes: {} }

  expect(arranged(['a', 'b', 'c'], state)).toEqual({ shown: ['c', 'b'], all: ['c', 'a', 'b'] })
})

test('moves a section, to the last place when told further', () => {
  expect(moved(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
  expect(moved(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a'])
})

test('moves an edge between two sections, never under a header', () => {
  expect(resized([200, 200, 200], 0, 50, 32)).toEqual([250, 150, 200])
  expect(resized([200, 200], 0, 500, 32)).toEqual([368, 32])
  expect(resized([200, 200], 0, -500, 32)).toEqual([32, 368])
})
