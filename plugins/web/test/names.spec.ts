import { expect, test } from 'bun:test'

import { toldOf } from '../page/src/domain/history'
import { nameIn, WORD_START } from '../page/src/domain/item-name'

test('a label that is only an address loses the plugin name', () => {
  expect(nameIn('jira:ACME-1')).toEqual({ title: 'ACME-1' })
  expect(nameIn('ACME-1 Add widgets')).toEqual({ code: 'ACME-1', title: 'Add widgets' })
  expect(nameIn('Note: widgets')).toEqual({ title: 'Note: widgets' })
})

test('a finished test run tells whether it passed', () => {
  const data = { passed: 3, failed: 1 }
  const event = { id: 1, at: 0, address: 'tests:/work/acme-api', name: 'tests-finished', data: data as object }
  expect(toldOf(event, new Map()).text).toBe('Tests failed in work/acme-api: 3 passed, 1 failed')
})

test('a long file name breaks at a dot, and keeps its extension', () => {
  expect('Acme.Api.Widgets.csproj'.split(WORD_START)).toEqual(['Acme', '.Api', '.Widgets.csproj'])
})
