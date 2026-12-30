import { expect, test } from 'bun:test'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { readDiff } from '../src/adapters/diff-reader'
import { git } from '../src/adapters/git-program'
import { revertChange } from '../src/adapters/revert'
import { commitFile, newRepository, write } from './repository'

type Repository = Awaited<ReturnType<typeof newRepository>>

const bytes = (folder: string, path: string) => readFileSync(join(folder, path))

const shown = async ({ folder, dataFolder }: Repository, path: string) => {
  const { files } = await readDiff({ folder, dataFolder, path })
  const [file] = files
  return { folder, dataFolder, path, version: file!.version, isStaged: file!.isStaged === true }
}

const restore = (folder: string, patch: string, ...options: string[]) => git(folder, ['apply', ...options, patch])

const everything = async (folder: string) => ({
  status: await git(folder, ['status', '--porcelain=v1', '--untracked-files=all']),
  index: await git(folder, ['ls-files', '--stage']),
})

const CONTENTS: [string, Buffer, Buffer][] = [
  ['text', Buffer.from('a\nb\n'), Buffer.from('a\nc\n')],
  ['no final newline', Buffer.from('a\nb'), Buffer.from('a\nc')],
  ['CRLF', Buffer.from('a\r\nb\r\n'), Buffer.from('a\r\nc\r\n')],
  ['latin-1', Buffer.from('caf\xe9\n', 'latin1'), Buffer.from('cr\xe8me\n', 'latin1')],
  ['binary', Buffer.from([0, 1, 2, 3]), Buffer.from([0, 9, 9, 9, 9])],
]

for (const [kind, before, after] of CONTENTS) {
  test(`reverting a changed ${kind} file is exact, and the saved patch restores it`, async () => {
    const repository = await newRepository()
    const { folder } = repository
    write(folder, 'other.txt', 'x\n')
    await git(folder, ['add', 'other.txt'])
    await Bun.write(join(folder, 'file'), before)
    await git(folder, ['add', 'file'])
    await git(folder, ['commit', '-m', 'file', '--', 'file'])
    await Bun.write(join(folder, 'file'), after)
    write(folder, 'widget.txt', 'two\n')
    const earlier = await everything(folder)

    const { patch } = await revertChange(await shown(repository, 'file'))

    expect(bytes(folder, 'file').equals(before)).toBe(true)
    expect(bytes(folder, 'widget.txt').toString()).toBe('two\n')
    expect((await everything(folder)).index).toBe(earlier.index)

    await restore(folder, patch)
    expect(bytes(folder, 'file').equals(after)).toBe(true)
    expect(await everything(folder)).toEqual(earlier)
  })
}

test('an added file is deleted and a deleted file is brought back, and both can be undone', async () => {
  const repository = await newRepository()
  const { folder } = repository
  write(folder, 'new.txt', 'new\n')
  write(folder, 'empty.txt', '')
  rmSync(join(folder, 'widget.txt'))
  const earlier = await everything(folder)

  const added = await revertChange(await shown(repository, 'new.txt'))
  const empty = await revertChange(await shown(repository, 'empty.txt'))
  const deleted = await revertChange(await shown(repository, 'widget.txt'))

  expect(existsSync(join(folder, 'new.txt'))).toBe(false)
  expect(existsSync(join(folder, 'empty.txt'))).toBe(false)
  expect(bytes(folder, 'widget.txt').toString()).toBe('one\n')

  for (const { patch } of [added, empty, deleted]) await restore(folder, patch)
  expect(bytes(folder, 'new.txt').toString()).toBe('new\n')
  expect(await everything(folder)).toEqual(earlier)
})

test('a staged file is unstaged only when it was shown as staged', async () => {
  const repository = await newRepository()
  const { folder } = repository
  write(folder, 'widget.txt', 'two\n')
  await git(folder, ['add', 'widget.txt'])
  write(folder, 'kept.txt', 'kept\n')
  await git(folder, ['add', 'kept.txt'])
  const request = await shown(repository, 'widget.txt')
  const earlier = await everything(folder)

  await expect(revertChange({ ...request, isStaged: false })).rejects.toThrow('staged')
  expect(await everything(folder)).toEqual(earlier)

  const { patch } = await revertChange(request)
  expect(bytes(folder, 'widget.txt').toString()).toBe('one\n')
  expect(await git(folder, ['diff', '--cached', '--name-only'])).toBe('kept.txt\n')

  await restore(folder, patch, '--index')
  expect(await everything(folder)).toEqual(earlier)
})

test('the exact bytes are kept next to the patch when Git rewrites line endings', async () => {
  const repository = await newRepository()
  const { folder } = repository
  await git(folder, ['config', 'core.autocrlf', 'input'])
  write(folder, 'widget.txt', 'one\r\ntwo\r\n')

  const { patch } = await revertChange(await shown(repository, 'widget.txt'))

  expect(bytes(folder, 'widget.txt').toString()).toBe('one\n')
  expect(readFileSync(patch.replace('.patch', '.orig')).toString()).toBe('one\r\ntwo\r\n')
})

test('one half of a rename is reverted and the other is left alone', async () => {
  const repository = await newRepository()
  const { folder } = repository
  await git(folder, ['mv', 'widget.txt', 'moved.txt'])

  await revertChange(await shown(repository, 'moved.txt'))

  expect(existsSync(join(folder, 'moved.txt'))).toBe(false)
  expect(existsSync(join(folder, 'widget.txt'))).toBe(false)
  expect(await git(folder, ['diff', '--cached', '--name-only'])).toBe('widget.txt\n')
})

test('a file under a new folder is named exactly', async () => {
  const repository = await newRepository()
  const { folder } = repository
  await commitFile(folder, 'a b [1].txt', 'x\n')
  write(folder, 'a b [1].txt', 'y\n')

  await revertChange(await shown(repository, 'a b [1].txt'))

  expect(bytes(folder, 'a b [1].txt').toString()).toBe('x\n')
})
