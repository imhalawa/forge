import { expect, test } from 'claude-code/testing'

import type { Registries, Review } from '../../types'
import { changeAt, commentsOf, draftsOf, messageOf, reviewPrompt, withDraftedFiles } from '../../src/state/review'

const DIFF = '@@ -1 +1,2 @@\n-one\n+1\n+2\n'
const file = { path: 'src/cart.ts', status: 'modified', additions: 2, deletions: 1, staged: 'none' } as const
const draft = { id: 'a', path: 'src/cart.ts', side: 'new', start: 1, end: 2, code: '1\n2', text: 'Why not 3?\nIt is prime.' } as const
const REVIEW: Review = { ticket: 'PROJ-1', lane: 'wt-1', name: 'Discount on the cart', worktree: '/w/acme', path: 'src/cart.ts', files: [file], diff: DIFF, note: '', drafts: [draft] }

test('only messages about a known file or comment are acted on', () => {
  const comment = { kind: 'comment', path: 'src/cart.ts', side: 'new', start: 1, end: 1, code: '1', text: 'Why?' }
  for (const good of [{ kind: 'send' }, { kind: 'editor' }, { kind: 'open', path: 'src/cart.ts' }, { kind: 'stage', path: 'src/cart.ts' }, { kind: 'discard', id: 'a' }, comment]) {
    expect(messageOf(good, REVIEW)).toEqual(good)
  }
  for (const bad of [
    null, 'send', { kind: 'push' }, { kind: 'stage', path: '../../etc/hosts' }, { kind: 'open' }, { kind: 'discard', id: 'b' },
    { ...comment, path: 'other.ts' }, { ...comment, side: 'both' }, { ...comment, start: 0 }, { ...comment, start: 2 }, { ...comment, text: ' ' }, { ...comment, code: 4 },
  ]) expect(messageOf(bad, REVIEW)).toBeUndefined()
})

test('a comment whose lines changed since is outdated, never moved', () => {
  expect(commentsOf(REVIEW)[0]!.isOutdated).toBe(false)
  expect(commentsOf({ ...REVIEW, diff: DIFF.replace('+2', '+5') })[0]!.isOutdated).toBe(true)
  expect(commentsOf({ ...REVIEW, diff: '' })[0]!.isOutdated).toBe(true)
})

test('a commented file stays in the list after its changes are gone', () =>
  expect(withDraftedFiles([file], ['src/cart.ts', 'src/gone.ts', 'src/gone.ts', '']).map(one => one.path)).toEqual(['src/cart.ts', 'src/gone.ts']))

test('stored comments of another shape are dropped', () =>
  expect(draftsOf([draft, { id: 'b' }, null, 'x'])).toEqual([draft]))

test('the change is found by its worktree, across tickets', () => {
  const registries = { files: { 'PROJ-1': { registry: { lanes: [{ id: 'wt-1', pr: 'S1·1', branch: 'PROJ-1-cart', worktree: '/w/acme' }], plan: { prs: [{ pr: 'S1·1', name: 'Discount on the cart' }] } } } } } as unknown as Registries
  expect(changeAt(registries, '/w/acme')).toEqual({ ticket: 'PROJ-1', lane: 'wt-1', name: 'Discount on the cart', worktree: '/w/acme' })
  expect(changeAt(registries, '/w/other')).toBeUndefined()
})

test('the prompt gives each comment with its place, its code and its words', () => {
  const prompt = reviewPrompt({ ...REVIEW, drafts: [draft, { ...draft, id: 'b', side: 'old', start: 1, end: 1, code: 'one', text: 'Keep this' }] })
  expect(prompt).toContain('1. src/cart.ts, lines 1-2\n   > 1\n   > 2\n   Why not 3?\n   It is prime.')
  expect(prompt).toContain('2. src/cart.ts, removed line 1\n   > one\n   Keep this')
  expect(prompt).toContain('forge:ship `comments wt-1` for PROJ-1')
})
