import { expect, test } from 'bun:test'
import { itemOf } from '@imhalawa/forge-sdk/work/work-item'

import { foundTasks } from '../src/domain/found-tasks'

const tasks = [itemOf({
  address: 'acme:1',
  node: { label: 'Widget' },
  children: [{ address: 'acme:2', node: { label: 'Gadget', tone: 'attention', state: 'waiting for you' } }],
})]

test('lists every task for no text, with its standing and address', () => {
  expect(foundTasks(tasks, '')).toEqual([{
    address: 'acme:1',
    node: { label: 'Widget', note: undefined, state: 'Waiting for you', url: '#/work/acme%3A1', tone: 'attention' },
  }])
})

test('a match in a part opens the task at that part', () => {
  const [found] = foundTasks(tasks, 'gadget')

  expect([found!.node.note, found!.node.url]).toEqual(['Gadget', '#/work/acme%3A1/acme%3A2'])
})

test('nothing is found for a text no task holds', () => {
  expect(foundTasks(tasks, 'sprocket')).toEqual([])
})
