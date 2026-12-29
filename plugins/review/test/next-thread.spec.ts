import { expect, test } from 'bun:test'

import { nextThread, openThreads, suggestions } from '../page/src/domain/next-thread'

const files = [{ path: 'a.txt' }, { path: 'b.txt' }]
const comments = [
  { id: '1', text: '', path: 'b.txt', line: 2, state: 'answered' as const },
  { id: '2', text: '', path: 'a.txt', line: 9, state: 'working' as const },
  { id: '3', text: '', path: 'a.txt', line: 1, state: 'waiting' as const },
  { id: '4', text: '', path: 'a.txt', line: 3, state: 'resolved' as const },
  { id: '5', text: '', path: 'a.txt', line: 4 },
]

test('open threads come in the order the review shows them', () => {
  expect(openThreads(files, comments).map(({ id }) => id)).toEqual(['3', '2', '1'])
})

test('each press goes to the thread after the last one, and round again', () => {
  const open = openThreads(files, comments)

  expect(nextThread(open)?.id).toBe('3')
  expect(nextThread(open, '3')?.id).toBe('2')
  expect(nextThread(open, '1')?.id).toBe('3')
  expect(nextThread(open, 'gone')?.id).toBe('3')
})

test('suggestions are stepped through in file order', () => {
  const suggested = [
    { id: 'b', text: '', path: 'b.txt', line: 1, isSuggested: true },
    { id: 'a', text: '', path: 'a.txt', line: 7, isSuggested: true },
    { id: 'gone', text: '', path: 'gone.txt', isSuggested: true },
  ]
  const found = suggestions(files, [...comments, ...suggested])

  expect(found.map(({ id }) => id)).toEqual(['a', 'b'])
  expect(nextThread(found, 'b')?.id).toBe('a')
})
