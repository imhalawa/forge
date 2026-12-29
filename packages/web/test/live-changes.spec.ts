import { expect, test } from 'bun:test'

import { isStale, messagesIn, widened } from '../page/src/domain/live-changes'

const about = (address: string) => `data: {"name":"view-updated","address":"${address}"}`

test('reads a message split over two chunks, and two messages in one', () => {
  const first = messagesIn(`: open\n\n${about('acme:1')}`)
  expect(first.messages).toEqual([': open'])

  const next = messagesIn(`${first.rest}\n\n${about('acme:2')}\n\n`)
  expect(next.messages).toEqual([about('acme:1'), about('acme:2')])
  expect(next.rest).toBe('')
})

test('only plugin changes with an address narrow what is fetched again', () => {
  expect(widened([], about('acme:1'))).toEqual(['acme:1'])
  expect(widened(['acme:1'], about('acme:2'))).toEqual(['acme:1', 'acme:2'])
  expect(widened([], ': open')).toEqual([])
  expect(widened(['acme:1'], 'data: {"name":"session-updated","address":"claude:1"}')).toBe('everything')
  expect(widened([], 'data: {"name":"view-updated"}')).toBe('everything')
  expect(widened([], 'data: view-updated')).toBe('everything')
  expect(widened('everything', about('acme:1'))).toBe('everything')
})

test('fetches again what is about a changed address, or built from many things', () => {
  const changed = ['acme:1']

  expect(isStale({ name: 'read-item', address: 'acme:1' }, changed)).toBe(true)
  expect(isStale({ name: 'read-item', address: 'acme:2' }, changed)).toBe(false)
  expect(isStale({ name: 'read-item', addresses: ['acme:2'] }, changed)).toBe(true)
  expect(isStale({ name: 'read-item', address: 'acme:2' }, changed, true)).toBe(true)
  expect(isStale({ plugin: 'acme' }, changed)).toBe(true)
  expect(isStale({ name: 'read-item', address: 'acme:2' }, 'everything')).toBe(true)
})
