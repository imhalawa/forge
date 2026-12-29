import { expect, test } from 'bun:test'

import { isSwitchedOff, listShortcuts, shortcutsNow } from '../page/src/domain/shortcuts'

const key = (name: string, held: Partial<Record<'metaKey' | 'ctrlKey', boolean>> = {}) =>
  ({ key: name, metaKey: false, ctrlKey: false, ...held })

test('only single-key shortcuts are switched off, and the list holds what is on screen', () => {
  expect(isSwitchedOff(key('a'), 'false')).toBe(true)
  expect(isSwitchedOff(key('?'), 'false')).toBe(true)
  expect(isSwitchedOff(key('k', { metaKey: true }), 'false')).toBe(false)
  expect(isSwitchedOff(key('Escape'), 'false')).toBe(false)
  expect(isSwitchedOff(key('a'), null)).toBe(false)
  expect(isSwitchedOff(key('z'), null, true)).toBe(true)
  expect(isSwitchedOff(key('Escape'), null, true)).toBe(false)

  const leave = listShortcuts([{ keys: 'a', label: 'Ask' }])
  expect(shortcutsNow()).toEqual([{ keys: 'a', label: 'Ask' }])
  leave()
  expect(shortcutsNow()).toEqual([])
})
