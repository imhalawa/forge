import { expect, test } from 'bun:test'

import { isOpenThread, threadWords } from '../page/src/domain/thread-mark'

const comment = { id: 'one', path: 'widget.txt', text: 'Why new?' }

test('a thread says where it stands', () => {
  expect(threadWords({ ...comment, state: 'waiting' })).toBe('Waiting for the agent')
  expect(threadWords({ ...comment, state: 'working' })).toBe('The agent is working')
  expect(threadWords({ ...comment, state: 'answered', isOutdated: true })).toBe('Answered')
  expect(threadWords({ ...comment, state: 'resolved' })).toBe('Resolved')
  expect(threadWords({ ...comment, isSuggested: true })).toBe('Suggested by an agent')
  expect(threadWords({ ...comment, isSent: true })).toBe('Sent')
  expect(threadWords({ ...comment, isOutdated: true })).toBe('The code changed since')
  expect(threadWords(comment)).toBe('Not sent yet')
})

test('only an unresolved thread holds back the approval', () => {
  expect(isOpenThread({ ...comment, state: 'answered' })).toBe(true)
  expect(isOpenThread({ ...comment, state: 'resolved' })).toBe(false)
  expect(isOpenThread(comment)).toBe(false)
})
