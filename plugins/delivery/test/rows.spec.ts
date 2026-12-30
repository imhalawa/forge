import { expect, test } from 'bun:test'
import { tmpdir } from 'node:os'

import { rowsOf } from '../src/queries/read-tree-rows'
import { run, SETTINGS } from './fixtures'

const TICKET = 'ACME-2'
const pullRequest = 'https://github.com/acme/acme-api/pull/7'

const rowsFor = (lane: Parameters<typeof run>[0]) => rowsOf(run({ subTask: TICKET, ...lane }), TICKET, SETTINGS)

test('a part with a pull request is left to the pull request row', () => {
  expect(rowsFor({ state: 'merged', prUrl: pullRequest })).toEqual([])
})

test('a stopped part stays, because it needs an answer', () => {
  expect(rowsFor({ state: 'stopped', prUrl: pullRequest })).toMatchObject([{ tone: 'attention' }])
})

test('the change can be looked at while an agent still works on it', () => {
  const folder = tmpdir()
  for (const state of ['building', 'changes', 'stopped']) {
    const [row] = rowsFor({ state, worktree: folder })
    expect(row?.actions).toMatchObject([{ label: 'Review', open: `git:${folder}` }])
  }
  const [dropped] = rowsFor({ state: 'dropped', worktree: folder })
  expect(dropped?.actions).toBeUndefined()
})

test('a review can be opened only while its folder is there', () => {
  const folder = tmpdir()
  const [row] = rowsFor({ state: 'review', worktree: folder })
  expect(row?.actions).toMatchObject([{ label: 'Review', open: `git:${folder}` }])

  const [gone] = rowsFor({ state: 'review', worktree: '/tmp/acme-folder-that-is-gone' })
  expect(gone?.actions).toBeUndefined()
})

test('a part that waits for your review keeps its button beside its pull request', () => {
  const folder = tmpdir()
  const [row] = rowsFor({ state: 'review', worktree: folder, prUrl: pullRequest })
  expect(row?.actions).toMatchObject([{ label: 'Review', open: `git:${folder}` }])
})

test('a pull request does not take away the button while an agent still works on it', () => {
  const folder = tmpdir()
  const [row] = rowsFor({ state: 'building', worktree: folder, prUrl: pullRequest })
  expect(row?.actions).toMatchObject([{ label: 'Review', open: `git:${folder}` }])
})
