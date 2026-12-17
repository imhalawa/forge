import { expect, test } from 'claude-code/testing'

import { byUser, confirm, leader, mention, NO_MENTIONS, onBranch, promote, toOpen, unconfirmed, WEIGHT } from '../../src/state/mentions'

test('a key leads once it scores 3 and at least twice the next one', () => {
  expect(leader({ 'PROJ-12': 2 })).toBeUndefined()
  expect(leader({ 'PROJ-12': 4, 'PROJ-90': 2 })).toBe('PROJ-12')
  expect(leader({ 'PROJ-12': 4, 'PROJ-90': 3 })).toBeUndefined()
})

test('the branch counts once, prompts add up, and the leader becomes the main item to open', () => {
  const branched = onBranch(NO_MENTIONS, 'PROJ-12-remove-config')
  expect(branched.scores).toEqual({ 'PROJ-12': WEIGHT.branch })
  expect(onBranch(branched, 'PROJ-12-remove-config')).toBe(branched)
  const prompted = mention(branched, 'look at PROJ-90 and PROJ-12', WEIGHT.prompt)
  expect(prompted.scores).toEqual({ 'PROJ-12': 5, 'PROJ-90': 2 })
  expect(prompted.main).toBe('PROJ-12')
  expect(toOpen(prompted)).toBe('PROJ-12')
  expect(toOpen(promote(prompted, 'PROJ-12'))).toBeUndefined()
})

test('text without a key changes nothing', () => {
  expect(mention(NO_MENTIONS, 'fix the build', WEIGHT.prompt)).toBe(NO_MENTIONS)
})

test('only the user\'s own prompts count as mentions, never a peer session, a notification or a plugin', () => {
  expect(['composer', 'bridge', 'sdk', 'slack-ping'].map(kind => byUser({ kind }))).toEqual([true, true, true, true])
  expect(['peer', 'peer-send-message', 'task-notification', 'coordinator', 'channel', 'plugin', 'unclassified'].map(kind => byUser({ kind }))).toEqual([false, false, false, false, false, false, false])
})

test('a key the user names is only a candidate: it never becomes the main item until the model confirms it', () => {
  const named = mention(mention(NO_MENTIONS, 'see PROJ-77', WEIGHT.prompt), 'and PROJ-77 again', WEIGHT.prompt)
  expect(named.main).toBeUndefined()
  expect(unconfirmed(named, 'see PROJ-77')).toEqual(['PROJ-77'])
  const confirmed = confirm(named, ['PROJ-77'])
  expect(confirmed.main).toBe('PROJ-77')
  expect(unconfirmed(confirmed, 'see PROJ-77')).toEqual([])
  expect(confirm(confirmed, ['PROJ-77'])).toBe(confirmed)
})

test('the branch key is confirmed on its own', () =>
  expect(onBranch(NO_MENTIONS, 'PROJ-12-remove-config').confirmed).toEqual(['PROJ-12']))
