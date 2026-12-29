import { expect, test } from 'bun:test'

import { announcementsOf } from '../page/src/domain/announce'
import type { CoreEvent } from '../page/src/domain/core-event'
import { showsIn, toldOf } from '../page/src/domain/history'

const event = (id: number, data: CoreEvent['data'], at = 20): CoreEvent => ({ id, at, name: 'note-added', data })

test('shows an event only where it says, and never one without words', () => {
  const events = [event(1, { text: 'A', show: ['toast'] }), event(2, { text: 'B' }), event(3, {})]
  const shownIn = (place: 'activity' | 'news') =>
    events.filter(one => showsIn(one, place)).map(one => toldOf(one).text)

  expect(announcementsOf(events, 10_000).map(told => told.text)).toEqual(['A'])
  expect(shownIn('activity')).toEqual(['B'])
  expect(shownIn('news')).toEqual([])
})

test('announces nothing older than the page', () => {
  expect(announcementsOf([event(1, { text: 'A', show: ['toast'] }, 1)], 10_000)).toEqual([])
})
