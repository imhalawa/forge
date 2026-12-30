import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'

import { readDiff } from '../src/adapters/diff-reader'
import { git } from '../src/adapters/git-program'
import { revertChange } from '../src/adapters/revert'
import { commitFile, newRepository, temporaryFolder, write } from './repository'

type Repository = Awaited<ReturnType<typeof newRepository>>

const read = (folder: string, path: string) => readFileSync(join(folder, path), 'utf8')

const shown = async ({ folder, dataFolder }: Repository, path: string) => {
  const { files } = await readDiff({ folder, dataFolder, path })
  const [file] = files
  return { folder, dataFolder, path, version: file!.version, isStaged: file!.isStaged === true }
}

const saved = ({ dataFolder }: Repository): string[] =>
  existsSync(join(dataFolder, 'reverted')) ? readdirSync(join(dataFolder, 'reverted')) : []

test('a file that changed since it was shown is left alone', async () => {
  const repository = await newRepository()
  const { folder } = repository
  write(folder, 'widget.txt', 'two\n')
  const request = await shown(repository, 'widget.txt')
  write(folder, 'widget.txt', 'three\n')

  await expect(revertChange(request)).rejects.toThrow('changed')

  expect(read(folder, 'widget.txt')).toBe('three\n')
  expect(saved(repository)).toEqual([])
})

test('a change of the index since it was shown is refused', async () => {
  const repository = await newRepository()
  const { folder } = repository
  write(folder, 'widget.txt', 'two\n')
  const request = await shown(repository, 'widget.txt')
  await git(folder, ['add', 'widget.txt'])

  await expect(revertChange(request)).rejects.toThrow('staged')

  write(folder, 'widget.txt', 'three\n')
  await git(folder, ['add', 'widget.txt'])
  write(folder, 'widget.txt', 'two\n')
  await expect(revertChange(await shown(repository, 'widget.txt'))).rejects.toThrow('partly staged')
  expect(read(folder, 'widget.txt')).toBe('two\n')
  expect(await git(folder, ['show', ':widget.txt'])).toBe('three\n')
})

test('nothing outside the working folder is touched', async () => {
  const repository = await newRepository()
  const { folder, dataFolder } = repository
  const outside = temporaryFolder()
  write(outside, 'secret.txt', 'secret\n')
  symlinkSync(join(outside, 'secret.txt'), join(folder, 'link'))
  const request = { folder, dataFolder, version: 'any', isStaged: false }

  for (const path of ['../data/x', join(outside, 'secret.txt'), 'link', '.git/config']) {
    await expect(revertChange({ ...request, path })).rejects.toThrow()
  }
  symlinkSync('widget.txt', join(folder, 'inner-link'))
  await expect(revertChange(await shown(repository, 'inner-link'))).rejects.toThrow('link')
  expect(read(outside, 'secret.txt')).toBe('secret\n')
})

test('a deleted file under a folder that became a link is refused', async () => {
  const repository = await newRepository()
  const { folder } = repository
  mkdirSync(join(folder, 'sub'))
  await commitFile(folder, 'sub/part.txt', 'part\n')
  const outside = temporaryFolder()
  rmSync(join(folder, 'sub'), { recursive: true })
  symlinkSync(outside, join(folder, 'sub'))

  await expect(revertChange(await shown(repository, 'sub/part.txt'))).rejects.toThrow('link')

  expect(readdirSync(outside)).toEqual([])
})

test('a deleted file whose place is taken by a folder or file is refused', async () => {
  const repository = await newRepository()
  const { folder } = repository
  rmSync(join(folder, 'widget.txt'))
  mkdirSync(join(folder, 'widget.txt'))
  write(folder, 'widget.txt/inner', 'inner\n')

  await expect(revertChange(await shown(repository, 'widget.txt'))).rejects.toThrow()

  expect(read(folder, 'widget.txt/inner')).toBe('inner\n')
})
