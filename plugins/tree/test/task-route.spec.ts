import { expect, test } from 'bun:test'
import { itemOf } from '@imhalawa/forge-sdk/work/work-item'

import { taskRoute } from '../page/src/domain/task-route'

const tasks = [itemOf({
  address: 'acme:1',
  node: { label: 'Widget' },
  children: [{ address: 'acme:2', node: { label: 'Gadget' } }, { address: 'acme:3', node: { label: 'Sprocket' } }],
})]

test('a task address shows that task and stays', () => {
  const { task, part, moved } = taskRoute(tasks, 'acme:1', 'acme:3')

  expect([task?.address, part?.address, moved]).toEqual(['acme:1', 'acme:3', undefined])
})

test('no address moves to the first task', () => {
  expect(taskRoute(tasks).moved).toBe('#/work/acme%3A1')
})

test('the address of a part moves to its task at that part', () => {
  expect(taskRoute(tasks, 'acme:3').moved).toBe('#/work/acme%3A1/acme%3A3')
})

test('an address in no task has none', () => {
  expect(taskRoute(tasks, 'acme:9')).toEqual({})
})
