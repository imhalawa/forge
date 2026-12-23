import { expect, test } from 'bun:test'

import type { Core } from '../../../packages/sdk/src'
import { changeRun } from '../src/change'
import { SETTINGS } from './fixtures'

const fakeCore = () => {
  const commits: unknown[] = []
  const core = {
    get: async () => undefined,
    list: async () => [],
    links: async () => [],
    commit: async (commit: unknown) => commits.push(commit),
  }
  return { core: core as unknown as Core, commits }
}

const lane = { id: 'wt-1', subTask: 'ACME-2', pr: 'S1·1', branch: 'widget', base: 'main', state: 'building' }

test('a change that breaks the schema is refused and nothing is stored', async () => {
  const { core, commits } = fakeCore()
  const change = { command: 'upsert', payload: { ...lane, state: 'almost' } }

  const changing = changeRun(core, SETTINGS, 'delivery:ACME-1', change)

  await expect(changing).rejects.toThrow('nothing was stored')
  expect(commits).toHaveLength(0)
})

test('a valid change is written against the version that was read', async () => {
  const { core, commits } = fakeCore()

  await changeRun(core, SETTINGS, 'delivery:ACME-1', { command: 'upsert', payload: lane })

  expect(commits[0]).toMatchObject({ writes: [{ key: 'ACME-1', expects: 0 }] })
})

test('the old store is never changed', async () => {
  const { core } = fakeCore()
  const settings = { ...SETTINGS, source: 'old-store' as const }

  const changing = changeRun(core, settings, 'delivery:ACME-1', { command: 'upsert', payload: lane })

  await expect(changing).rejects.toThrow('old Forge')
})
