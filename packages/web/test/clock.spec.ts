import { expect, test } from 'bun:test'

import { clock } from '../page/src/domain/clock'

test('reads a time counted in seconds as the same moment in milliseconds', () => {
  expect(clock(1_800_000_000)).toBe(clock(1_800_000_000_000))
})
