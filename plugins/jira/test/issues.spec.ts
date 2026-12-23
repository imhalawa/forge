import { expect, test } from 'bun:test'

import { answerOf } from '../src/adapters/jira-answers'
import { ticketsIn } from '../src/adapters/jira-issues'
import { stageOf } from '../src/domain/stage'
import { keyOf } from '../src/domain/ticket-key'
import type { Settings } from '../src/settings'

const settings = {
  stages: { 'In review': 'doing' },
  doneStatuses: ['Shipped'],
  categories: { new: 'todo' },
} as unknown as Settings

const issue = {
  key: 'ACME-2',
  fields: {
    summary: 'Widget',
    status: { name: 'Open', statusCategory: { key: 'new' } },
    parent: { key: 'ACME-1', fields: { summary: 'Parent' } },
    issuelinks: [{ type: { name: 'Blocks' }, inwardIssue: { key: 'ACME-3', fields: {} } }],
  },
}

test('reads issues without taking their parent or linked stubs as tickets', () => {
  const answer = answerOf({ content: [{ text: JSON.stringify({ issues: [issue] }) }] })

  const items = ticketsIn(answer, 'acme.example')

  expect(items).toHaveLength(1)
  expect(items[0]).toMatchObject({ key: 'ACME-2', parent: 'ACME-1', blockers: ['ACME-3'] })
  expect(items[0]?.url).toBe('https://acme.example/browse/ACME-2')
})

test('refuses an error answer', () => {
  expect(() => answerOf('{"errorMessages":["No such issue"]}')).toThrow('No such issue')
  expect(() => answerOf('not allowed')).toThrow('not allowed')
})

test('takes the stage from the settings first, then from the Jira category', () => {
  expect(stageOf({ status: 'In review', category: 'new' }, settings)).toBe('doing')
  expect(stageOf({ status: 'Shipped', category: '' }, settings)).toBe('done')
  expect(stageOf({ status: 'Open', category: 'new' }, settings)).toBe('todo')
  expect(stageOf({ status: 'Odd', category: '' }, settings)).toBeUndefined()
})

test('only a real ticket key is read from an address', () => {
  expect(keyOf('jira:ACME-1')).toBe('ACME-1')
  expect(keyOf('jira:ACME-1) OR key in (ACME-2')).toBeUndefined()
})
