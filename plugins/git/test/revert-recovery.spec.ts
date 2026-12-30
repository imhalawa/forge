import { expect, test } from 'bun:test'
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { readDiff } from '../src/adapters/diff-reader'
import { git } from '../src/adapters/git-program'
import { revertChange } from '../src/adapters/revert'
import { commitFile, newRepository, write } from './repository'

type Repository = Awaited<ReturnType<typeof newRepository>>

const shown = async ({ folder, dataFolder }: Repository, path: string) => {
  const { files } = await readDiff({ folder, dataFolder, path })
  const file = files[0]!
  const hunks = (file.patch ?? '').match(/^@@ [^@]+@@/gmu) ?? []
  return { request: { folder, dataFolder, path, version: file.version, isStaged: file.isStaged === true }, hunks }
}

const numbered = Array.from({ length: 30 }, (_, at) => `line ${at}`)
const committed = `${numbered.join('\n')}\n`
const edited = `${numbered.with(2, 'TWO').with(25, 'LATE').join('\r\n')}\r\n`

for (const isStaged of [false, true]) {
  test(`a hunk revert that would rewrite every line ending is refused, staged: ${isStaged}`, async () => {
    const repository = await newRepository()
    const { folder } = repository
    await git(folder, ['config', 'core.autocrlf', 'input'])
    await commitFile(folder, 'lines.txt', committed)
    write(folder, 'lines.txt', edited)
    if (isStaged) await git(folder, ['add', 'lines.txt'])
    const { request, hunks } = await shown(repository, 'lines.txt')

    await expect(revertChange({ ...request, hunk: hunks[0]! })).rejects.toThrow('whole file')

    expect(readFileSync(join(folder, 'lines.txt'), 'latin1')).toBe(edited)
  })
}

test('the saved copies stay when Git fails while it reverts', async () => {
  const repository = await newRepository()
  const { folder, dataFolder } = repository
  mkdirSync(join(folder, 'locked'))
  await commitFile(folder, 'locked/part.txt', 'one\n')
  write(folder, 'locked/part.txt', 'two\n')
  const { request } = await shown(repository, 'locked/part.txt')
  chmodSync(join(folder, 'locked'), 0o500)

  await expect(revertChange(request)).rejects.toThrow('reverted')

  chmodSync(join(folder, 'locked'), 0o700)
  const saved = readdirSync(join(dataFolder, 'reverted'))
  expect(saved).toHaveLength(2)
  expect(existsSync(join(dataFolder, 'reverted', saved[0]!))).toBe(true)
})
