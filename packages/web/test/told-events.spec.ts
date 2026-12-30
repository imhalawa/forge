import { expect, test } from 'bun:test'

import { followedNames, TOLD_EVENTS } from '../src/adapters/told-events'

const plugin = (announce: string[], refreshOn?: string[]) => ({ manifest: { contributes: { announce, refreshOn } } })

test('follows what added plugins announce or refresh on, each name once', () => {
  const names = followedNames([plugin(['note-added', 'view-updated']), plugin([], ['note-moved']), {}])

  expect(names).toEqual([...TOLD_EVENTS, 'note-added', 'note-moved'])
})

test('knows the events of the core only', () => {
  expect(TOLD_EVENTS).toEqual(['view-updated', 'link-added', 'link-removed', 'plugin-updated', 'theme-updated'])
})
