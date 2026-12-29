import { expect, test } from 'bun:test'

import { input } from '../../../plugins/claude/src/commands/start-session'
import { formFields, missingIn } from '../page/src/domain/new-work'
import { kindOf } from '../page/src/domain/settings-fields'

test('a form shows only the input fields that have a title', () => {
  const asked = {
    properties: { name: { type: 'string', title: 'Name' }, type: { type: 'string' } },
    required: ['name'],
  }

  expect(formFields(asked)).toEqual({ fields: { name: { type: 'string', title: 'Name' } }, required: ['name'] })
})

test('a multiline string is a long field', () => {
  expect(kindOf({ type: 'string', format: 'multiline' })).toBe('long')
})

test('names the empty required fields by their titles', () => {
  expect(missingIn(input, { title: 'Look', folder: ' ' })).toEqual(['Folder', 'What should it do?'])
})
