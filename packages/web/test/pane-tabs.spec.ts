import { expect, test } from 'bun:test'

import { chosenTab } from '../page/src/domain/pane-tabs'
import { sideSizes } from '../page/src/hooks/use-pane'

test('keeps a chosen tab while it is there', () => {
  const tabs = ['Chat', 'notes:side']

  expect(chosenTab(tabs, 'notes:side', 'Chat')).toBe('notes:side')
  expect(chosenTab(tabs, 'gone:side', 'Chat')).toBe('Chat')
  expect(chosenTab(tabs, undefined, 'Chat')).toBe('Chat')
})

test('a side pane with a session is as wide as sized', () => {
  const size = { width: 480, widest: 600, resize: () => {}, reset: () => {} }
  const pane = { isHidden: false, hide: () => {}, sized: () => size }
  const docking = { isLeftDocked: true, isChatDocked: true }

  expect(sideSizes(pane, pane, { ...docking, hasSession: true }).chatWidth).toBe(480)
  expect(sideSizes(pane, pane, { ...docking, hasSession: false }).chatWidth).toBe(220)
})
