import { expect, test } from 'bun:test'
import { titleIn, WORD_START } from '@imhalawa/forge-sdk/work/item-name'

test('a label that is only an address loses the plugin name', () => {
  expect(titleIn('jira:ACME-1')).toBe('ACME-1')
  expect(titleIn('ACME-1 Add widgets')).toBe('ACME-1 Add widgets')
  expect(titleIn('Note: widgets')).toBe('Note: widgets')
})

test('a long file name breaks at a dot, and keeps its extension', () => {
  expect('Acme.Api.Widgets.csproj'.split(WORD_START)).toEqual(['Acme', '.Api', '.Widgets.csproj'])
})
