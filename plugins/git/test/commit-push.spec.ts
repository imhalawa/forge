import { expect, test } from 'bun:test'
import { join } from 'node:path'

import { git, gitLine } from '../src/adapters/git-program'
import { commitStaged } from '../src/commands/commit-staged-files'
import { pushFrom } from '../src/commands/push-branch'
import { commitFile, identify, newRepository, write } from './repository'

const SETTINGS = { worktreeFolder: '.worktrees', editor: 'none' }

test('commit takes exactly what is staged, with the key first and no AI credit', async () => {
  const { folder } = await newRepository()
  write(folder, 'widget.txt', 'unstaged\n')
  write(folder, 'staged.txt', 'staged\n')

  await expect(commitStaged(folder, 'ACME-1 nothing', 'ACME-1')).rejects.toThrow('Nothing is staged')
  await git(folder, ['add', '--', 'staged.txt'])

  await expect(commitStaged(folder, 'add ACME-1', 'ACME-1')).rejects.toThrow('start with ACME-1')
  await expect(commitStaged(folder, 'ACME-10 add', 'ACME-1')).rejects.toThrow('start with ACME-1')
  const credited = 'ACME-1 add\n\nCo-Authored-By: Claude <noreply@anthropic.com>'
  await expect(commitStaged(folder, credited, 'ACME-1')).rejects.toThrow('credits an AI')

  await commitStaged(folder, 'ACME-1 add the staged file', 'ACME-1')
  expect(await gitLine(folder, ['show', '--name-only', '--format=', 'HEAD'])).toBe('staged.txt')
  expect(await gitLine(folder, ['diff', '--name-only'])).toBe('widget.txt')
})

test('push never goes to the default branch, and overwrites only after a rebase', async () => {
  const { root, remote, folder } = await newRepository()
  await expect(pushFrom(folder, SETTINGS, true)).rejects.toThrow('default branch')

  await git(folder, ['checkout', '-b', 'ACME-1-widget'])
  await commitFile(folder, 'first.txt', 'first\n')
  await pushFrom(folder, SETTINGS, false)

  await git(folder, ['commit', '--amend', '-m', 'ACME-1 reworded'])
  await expect(pushFrom(folder, SETTINGS, false)).rejects.toThrow()
  const { commit } = await pushFrom(folder, SETTINGS, true)
  expect(await gitLine(remote, ['rev-parse', 'ACME-1-widget'])).toBe(commit)

  const other = join(root, 'other')
  await git(root, ['clone', '--branch', 'ACME-1-widget', remote, other])
  await identify(other)
  await commitFile(other, 'theirs.txt', 'theirs\n')
  await git(other, ['push'])

  await git(folder, ['commit', '--amend', '-m', 'ACME-1 reworded again'])
  await expect(pushFrom(folder, SETTINGS, true)).rejects.toThrow()
})
