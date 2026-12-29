import { expect, test } from 'bun:test'

import { followedNames, TOLD_EVENTS } from '../src/adapters/told-events'

const plugin = (state: string, announce: string[]) => ({ state, manifest: { contributes: { announce } } })

test('follows what running plugins announce, each name once', () => {
  const names = followedNames([plugin('running', ['note-added', 'view-updated']), plugin('stopped', ['hidden'])])

  expect(names).toEqual([...TOLD_EVENTS, 'note-added'])
})
