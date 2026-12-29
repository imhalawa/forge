import { expect, test } from 'bun:test'

import { announcementsOf } from '../page/src/domain/announce'

const session = (id: number, at: number, state: string) =>
  ({ id, at, name: 'session-updated', address: 'claude:one', data: { state } as object })

test('announces only new waiting or finished sessions', () => {
  const events = [session(1, 1, 'waiting'), session(2, 20, 'working'), session(3, 30, 'idle')]

  const texts = announcementsOf(events, 10_000, new Map([['claude:one', 'Widget']])).map(told => told.text)

  expect(texts).toEqual(['Widget is done'])
})
