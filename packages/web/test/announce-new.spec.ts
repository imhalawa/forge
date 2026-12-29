import { expect, test } from 'bun:test'

import { heardNow } from '../page/src/domain/heard'

test('says each new entry once, and nothing that was there on the first read', () => {
  const first = heardNow(undefined, [{ id: '1', words: 'old' }])
  expect(first.said).toEqual([])

  const second = heardNow(first.seen, [{ id: '1', words: 'old' }, { id: '2', words: 'new' }])
  expect(second.said).toEqual([{ id: '2', words: 'new' }])
  const third = heardNow(second.seen, [{ id: '2', words: 'new' }])
  expect(third.said).toEqual([])
  expect(heardNow(third.seen, [{ id: '1', words: 'old' }]).said).toEqual([{ id: '1', words: 'old' }])
})
