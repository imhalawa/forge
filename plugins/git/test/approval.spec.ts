import type { Core } from '@imhalawa/forge-sdk'
import { expect, test } from 'bun:test'

import { readDiff } from '../src/adapters/diff-reader'
import { git } from '../src/adapters/git-program'
import { allowCommit } from '../src/commands/allow-commit'
import { checkApproved } from '../src/commands/commit-staged-files'
import { CHANGED_SINCE } from '../src/domain/approval'
import { newRepository, write } from './repository'

const madeUpStore = (): Core => {
  const documents = new Map<string, unknown>()
  const core = {
    get: async (_: string, key: string) => (documents.has(key) ? { value: documents.get(key) } : undefined),
    put: async (_: string, key: string, value: unknown) => documents.set(key, value),
  }
  return core as unknown as Core
}

test('only files you approved can be committed', async () => {
  const { folder, dataFolder } = await newRepository()
  const core = madeUpStore()
  write(folder, 'widget.txt', 'two\n')
  await git(folder, ['add', '--', 'widget.txt'])
  const check = () => checkApproved(core, folder, dataFolder)
  await expect(check()).rejects.toThrow('has not approved')

  const { files } = await readDiff({ folder, dataFolder })
  const stale = { 'widget.txt': 'v0' }
  await expect(allowCommit({ core, folder, dataFolder }, stale)).rejects.toThrow(CHANGED_SINCE)
  await allowCommit({ core, folder, dataFolder }, { 'widget.txt': files[0]!.version })
  await check()

  write(folder, 'widget.txt', 'three\n')
  await expect(check()).rejects.toThrow('has not approved')
  await git(folder, ['commit', '-am', 'ACME-1 commit'])
  await check()
})
