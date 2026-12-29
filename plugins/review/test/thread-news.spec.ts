import { expect, test } from 'bun:test'

import { threadNews } from '../page/src/domain/thread-news'
import type { ReviewComment } from '../page/src/domain/review'

const agent = { from: 'agent', text: 'Renamed.' }

const thread = (state: string, from: string[]) =>
  ({ id: 'c', path: 'a.ts', text: 'Name it.', state, replies: from.map(one => ({ ...agent, from: one })) })

const idOf = (state: string, from: string[]) => threadNews([thread(state, from) as ReviewComment])[0]!.id

test('a thread is news for a new state or agent reply, not for your own reply', () => {
  expect(idOf('open', ['agent', 'you'])).toBe(idOf('open', ['agent']))
  expect(idOf('open', ['agent', 'agent'])).not.toBe(idOf('open', ['agent']))
  expect(idOf('resolved', ['agent'])).not.toBe(idOf('open', ['agent']))
})
