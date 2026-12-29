import { expect, test } from 'bun:test'

import { paneWidth } from '../page/src/domain/pane-width'

test('a pane stays between its least width and its share of the window', () => {
  expect(paneWidth(100, 1440)).toBe(200)
  expect(paneWidth(640, 1440)).toBe(403)
  expect(paneWidth(640, 3435)).toBe(640)
  expect(paneWidth(320, 600)).toBe(200)
})
