import { expect, test } from 'claude-code/testing'

import { leader, mention, NO_MENTIONS, onBranch, promote, toOpen, WEIGHT } from '../../src/state/mentions'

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
