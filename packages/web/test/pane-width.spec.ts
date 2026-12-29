import { expect, test } from 'bun:test'

import { paneHeight, paneWidth, takenBeside } from '../page/src/domain/pane-width'

test('a pane stays between its least width and its share of the window', () => {
  expect(paneWidth(100, 1440, 0)).toBe(200)
  expect(paneWidth(640, 1440, 0)).toBe(640)
  expect(paneWidth(2000, 3435, 0)).toBe(1200)
  expect(paneWidth(900, 1100, 0)).toBe(495)
})

test('a pane leaves the centre 480px beside the other islands', () => {
  expect(takenBeside(280)).toBe(362)
  expect(paneWidth(900, 1100, 362)).toBe(258)
  expect(paneWidth(900, 800, 362)).toBe(200)
})

test('a pane height stays between its limits', () => {
  expect(paneHeight(10, 1000)).toBe(96)
  expect(paneHeight(900, 1000)).toBe(600)
})
