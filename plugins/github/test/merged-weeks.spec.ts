import { expect, test } from 'bun:test'

import { mergedEachWeek } from '../page/src/domain/merged-weeks'

test('counts a merged pull request once, in the week it merged', () => {
  const now = Date.UTC(2026, 11, 28)
  const day = 86_400_000
  const event = (id: number, address: string, state: string, daysAgo: number) =>
    ({ id, name: 'change-updated', address, data: { state }, at: now - daysAgo * day })
  const events = [event(1, 'github:7', 'merged', 9), event(2, 'github:7', 'merged', 1), event(3, 'github:8', 'open', 1)]

  expect(mergedEachWeek(events, now).map(({ amount }) => amount)).toEqual([0, 0, 1, 0])
})
