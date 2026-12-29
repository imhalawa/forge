import { expect, test } from 'bun:test'

import { canScroll } from '../page/src/domain/scroll-room'

const long = { scrollTop: 100, clientHeight: 200, scrollHeight: 500 }

test('the wheel scrolls a long thread until its end, then the file again', () => {
  expect(canScroll(long, 40)).toBe(true)
  expect(canScroll(long, -40)).toBe(true)
  expect(canScroll({ ...long, scrollTop: 300 }, 40)).toBe(false)
  expect(canScroll({ ...long, scrollTop: 0 }, -40)).toBe(false)
  expect(canScroll({ ...long, scrollTop: 0, scrollHeight: 200 }, 40)).toBe(false)
})
