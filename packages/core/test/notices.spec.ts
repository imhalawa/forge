import { expect, test } from 'bun:test'

import { Store } from '../src/store/store'
import { makeFolder } from './fixtures'

test('answers the newest events that tell you something, however many came after them', () => {
  const store = new Store(makeFolder())
  const add = (name: string, data: Record<string, unknown>) => store.events.add('acme', { name, data })
  add('widget-updated', { text: 'first', show: ['toast'] })
  add('widget-updated', { text: 'quiet' })
  add('widget-updated', { show: ['news'] })
  add('gadget-updated', { text: 'other name', show: ['news'] })
  add('widget-updated', { text: 'second', show: ['activity', 'news'] })
  add('widget-updated', { text: 'third', show: ['toast'] })

  const told = (limit: number) => store.events.notices(['widget-updated'], limit).map(event => event.data.text)
  expect(told(10)).toEqual(['third', 'second', 'first'])
  expect(told(2)).toEqual(['third', 'second'])
  expect(store.events.notices([], 10)).toEqual([])
})
