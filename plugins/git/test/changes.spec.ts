import { expect, test } from 'bun:test'
import { symlinkSync } from 'node:fs'
import { join } from 'node:path'

import { readDiff } from '../src/adapters/diff-reader'
import { findFolder, insideFolder } from '../src/adapters/folder-address'
import { git } from '../src/adapters/git-program'
import { FILE_CHANGED, stageFile } from '../src/adapters/staging'
import { newRepository, write } from './repository'

const staged = async (folder: string): Promise<string> => git(folder, ['diff', '--cached', '--name-only'])

test('stage takes the version that was looked at, and refuses a file that changed since', async () => {
  const { folder, dataFolder } = await newRepository()
  write(folder, 'widget.txt', 'two\n')
  write(folder, 'new.txt', 'new\n')

  const { files } = await readDiff({ folder, dataFolder })
  expect(files.map(file => [file.path, file.state, file.isStaged])).toEqual([
    ['new.txt', 'added', false],
    ['widget.txt', 'changed', false],
  ])
  const [, widget] = files
  const request = { folder, dataFolder, path: 'widget.txt', version: widget!.version, isStaged: true }

  write(folder, 'widget.txt', 'three\n')
  await expect(stageFile(request)).rejects.toThrow(FILE_CHANGED)
  expect(await staged(folder)).toBe('')

  write(folder, 'widget.txt', 'two\n')
  await stageFile(request)
  expect(await staged(folder)).toBe('widget.txt\n')

  write(folder, 'widget.txt', 'three\n')
  const later = await readDiff({ folder, dataFolder, path: 'widget.txt' })
  expect(later.files[0]!.isStaged).toBeUndefined()
})

test('paths stay inside the folder', async () => {
  const { root, folder, dataFolder } = await newRepository()
  symlinkSync(root, join(folder, 'outside'))

  expect(() => insideFolder(folder, '../data')).toThrow()
  expect(() => insideFolder(folder, root)).toThrow()
  expect(() => insideFolder(folder, 'outside/data')).toThrow()
  await expect(readDiff({ folder, dataFolder, path: '../data' })).rejects.toThrow()
  await expect(readDiff({ folder, dataFolder, base: '--output=x' })).rejects.toThrow()
  expect(await findFolder(`git:${root}`)).toBeUndefined()
  expect(await findFolder(`git:${folder}`)).toBe(folder)
})
