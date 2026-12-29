import { expect, test } from 'bun:test'

import { chatKey } from '../page/src/domain/chat-keys'

test('sends on Enter and breaks the line with the command key', () => {
  const enter = { key: 'Enter', metaKey: false, ctrlKey: false, shiftKey: false, isComposing: false }

  expect(chatKey(enter)).toBe('send')
  expect(chatKey({ ...enter, metaKey: true })).toBe('break')
  expect(chatKey({ ...enter, ctrlKey: true })).toBe('break')
  expect(chatKey({ ...enter, shiftKey: true })).toBeUndefined()
  expect(chatKey({ ...enter, isComposing: true })).toBeUndefined()
  expect(chatKey({ ...enter, key: 'a' })).toBeUndefined()
})
