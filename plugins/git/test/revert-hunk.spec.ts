import { expect, test } from 'bun:test'
import { chmodSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { readDiff } from '../src/adapters/diff-reader'
import { git } from '../src/adapters/git-program'
import { revertChange } from '../src/adapters/revert'
import { commitFile, newRepository, write } from './repository'

type Repository = Awaited<ReturnType<typeof newRepository>>

const read = (folder: string, path: string) => readFileSync(join(folder, path), 'latin1')

const shown = async ({ folder, dataFolder }: Repository, path: string) => {
  const { files } = await readDiff({ folder, dataFolder, path })
  const file = files[0]!
  const hunks = (file.patch ?? '').match(/^@@ [^@]+@@/gmu) ?? []
  return { request: { folder, dataFolder, path, version: file.version, isStaged: file.isStaged === true }, hunks }
}

const block = 'start\nsame\nsame\nsame\nsame\nsame\nsame\nend\n'
const before = `top\n${block}${block}${block}`
const lines = (text: string) => text.split('\n')
const withAdded = (text: string) => ['top', ...Array(20).fill('added'), ...lines(text).slice(1)].join('\n')
const withChange = (text: string, at: number) => lines(text).with(at, 'CHANGED').join('\n')

const changed = async () => {
  const repository = await newRepository()
  await commitFile(repository.folder, 'blocks.txt', before)
  const after = withChange(withAdded(before), 20 + 12)
  write(repository.folder, 'blocks.txt', after)
  return { repository, after }
}

test('only the chosen hunk is reverted, also among equal blocks, and the patch restores it', async () => {
  const { repository, after } = await changed()
  const { folder } = repository
  const { request, hunks } = await shown(repository, 'blocks.txt')
  expect(hunks).toHaveLength(2)

  const { patch } = await revertChange({ ...request, hunk: hunks[1]! })

  expect(read(folder, 'blocks.txt')).toBe(withAdded(before))
  await git(folder, ['apply', patch])
  expect(read(folder, 'blocks.txt')).toBe(after)

  await revertChange({ ...request, hunk: hunks[0]! })
  expect(read(folder, 'blocks.txt')).toBe(withChange(before, 12))
})

test('of two equal hunks the chosen one is reverted, not the one Git meets first', async () => {
  const repository = await newRepository()
  const { folder } = repository
  await commitFile(folder, 'blocks.txt', before)
  const first = withChange(withAdded(before), 20 + 10)
  write(folder, 'blocks.txt', withChange(first, 20 + 18))
  const { request, hunks } = await shown(repository, 'blocks.txt')
  expect(hunks).toHaveLength(3)

  await revertChange({ ...request, hunk: hunks[2]! })

  expect(read(folder, 'blocks.txt')).toBe(first)
})

test('a hunk of a staged file is unstaged with it, and nothing else', async () => {
  const { repository } = await changed()
  const { folder } = repository
  await git(folder, ['add', 'blocks.txt'])
  const { request, hunks } = await shown(repository, 'blocks.txt')

  const { patch } = await revertChange({ ...request, hunk: hunks[1]! })

  expect(read(folder, 'blocks.txt')).toBe(withAdded(before))
  expect(await git(folder, ['show', ':blocks.txt'])).toBe(withAdded(before))
  await git(folder, ['apply', '--index', patch])
  expect(read(folder, 'blocks.txt')).toBe(withChange(withAdded(before), 32))
})

test('a changed file mode stays when a hunk is reverted', async () => {
  const { repository } = await changed()
  const file = join(repository.folder, 'blocks.txt')
  chmodSync(file, 0o755)
  const { request, hunks } = await shown(repository, 'blocks.txt')

  await revertChange({ ...request, hunk: hunks[1]! })

  expect(statSync(file).mode & 0o777).toBe(0o755)
})

test('a hunk that is not there, or of an added or binary file, is refused', async () => {
  const { repository, after } = await changed()
  const { folder } = repository
  write(folder, 'new.txt', 'new\n')
  const known = await shown(repository, 'blocks.txt')
  const added = await shown(repository, 'new.txt')

  await expect(revertChange({ ...known.request, hunk: '@@ -9,9 +9,9 @@' })).rejects.toThrow('hunk')
  await expect(revertChange({ ...added.request, hunk: added.hunks[0]! })).rejects.toThrow('whole file')
  expect(read(folder, 'blocks.txt')).toBe(after)
  expect(read(folder, 'new.txt')).toBe('new\n')
})
