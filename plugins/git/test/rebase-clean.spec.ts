import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { git, gitLine } from '../src/adapters/git-program'
import { makeWorktree } from '../src/contracts/prepare-worktree'
import { rebaseOnto } from '../src/contracts/rebase-branch'
import { removeCleanWorktree } from '../src/contracts/remove-worktree'
import { commitFile, newRepository, write } from './repository'

const prepare = (folder: string, branch: string) =>
  makeWorktree({ folder, worktreeFolder: '.worktrees', branch, base: 'origin/main' })

test('rebase undoes itself at a conflict and names the files', async () => {
  const { folder } = await newRepository()
  await git(folder, ['checkout', '-b', 'side'])
  await commitFile(folder, 'widget.txt', 'side\n')
  await git(folder, ['checkout', 'main'])
  await commitFile(folder, 'widget.txt', 'main\n')
  await git(folder, ['checkout', 'side'])
  const before = await gitLine(folder, ['rev-parse', 'HEAD'])

  expect(await rebaseOnto(folder, 'main')).toEqual({ isDone: false, conflicts: ['widget.txt'] })
  expect(await gitLine(folder, ['rev-parse', 'HEAD'])).toBe(before)
  expect(await gitLine(folder, ['status', '--porcelain'])).toBe('')
  await expect(rebaseOnto(folder, '--exec=true')).rejects.toThrow()
})

test('rebase keeps unsaved work when putting it back would conflict', async () => {
  const { folder } = await newRepository()
  await git(folder, ['checkout', '-b', 'side'])
  await git(folder, ['checkout', 'main'])
  await commitFile(folder, 'widget.txt', 'main\n')
  await git(folder, ['checkout', 'side'])
  write(folder, 'widget.txt', 'unsaved\n')
  const before = await gitLine(folder, ['rev-parse', 'HEAD'])

  expect(await rebaseOnto(folder, 'main')).toEqual({ isDone: false, conflicts: ['widget.txt'] })
  expect(await gitLine(folder, ['rev-parse', 'HEAD'])).toBe(before)
  expect(readFileSync(join(folder, 'widget.txt'), 'utf8')).toBe('unsaved\n')
  expect(await gitLine(folder, ['stash', 'list'])).toBe('')
})

test('clean keeps what is unsaved and never removes the main working folder', async () => {
  const { folder } = await newRepository()
  expect(await removeCleanWorktree(folder)).toMatchObject({ isRemoved: false })

  await expect(prepare(folder, '-bad')).rejects.toThrow()
  await expect(prepare(folder, '../../escape')).rejects.toThrow()
  const worktree = await prepare(folder, 'ACME-1-widget')

  write(worktree.folder, 'unsaved.txt', 'unsaved\n')
  expect(await removeCleanWorktree(worktree.folder)).toEqual({ isRemoved: false, reason: 'It has 1 changed files.' })

  await git(worktree.folder, ['add', '--', 'unsaved.txt'])
  await git(worktree.folder, ['commit', '-m', 'ACME-1 keep'])
  const kept = await removeCleanWorktree(worktree.folder)
  expect(kept.reason).toBe('It has 1 commits that are not on origin.')

  await git(worktree.folder, ['push', 'origin', 'ACME-1-widget'])
  expect(await removeCleanWorktree(worktree.folder)).toEqual({ isRemoved: true })
  expect(existsSync(worktree.folder)).toBe(false)
})
