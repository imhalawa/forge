import { expect, test } from 'bun:test'

import { paneHeight, paneWidth } from '../page/src/domain/pane-width'

test('a pane stays between its least width and its share of the window', () => {
  expect(paneWidth(100, 1440)).toBe(200)
  expect(paneWidth(640, 1440)).toBe(640)
  expect(paneWidth(2000, 3435)).toBe(1200)
  expect(paneWidth(320, 600)).toBe(270)
})

test('a pane height stays between its limits', () => {
  expect(paneHeight(10, 1000)).toBe(96)
  expect(paneHeight(900, 1000)).toBe(600)
})
