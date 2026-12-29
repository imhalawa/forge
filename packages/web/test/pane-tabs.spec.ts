import { expect, test } from 'bun:test'

import { chosenTab } from '../page/src/domain/pane-tabs'
import { paneWidth } from '../page/src/domain/pane-width'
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

test('a module page leaves its centre 720px without changing what was saved', () => {
  const sized = (wanted: number) => (taken = 0) => {
    const width = paneWidth(wanted, 1440, taken)
    return { width, widest: width, resize: () => {}, reset: () => {} }
  }
  const pane = (wanted: number) => ({ isHidden: false, hide: () => {}, sized: sized(wanted) })
  const docking = { isLeftDocked: true, isChatDocked: true, hasSession: true, isWide: true }
  const { chatWidth, leftSize } = sideSizes(pane(230), pane(648), docking)

  expect(leftSize.width).toBe(230)
  expect(chatWidth).toBe(408)
  expect(1440 - 82 - leftSize.width - chatWidth).toBe(720)
})
