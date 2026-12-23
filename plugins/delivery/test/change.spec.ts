import { expect, test } from 'bun:test'

import type { Asked, Core } from '@imhalawa/forge-sdk'

import { type Change, changeRun } from '../src/contracts/change-run'
import type { Settings } from '../src/settings'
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

const asked = (core: Core, settings: Settings, input: Change): Asked<Settings, Change> => {
  const change = { core, settings, address: 'delivery:ACME-1', input }
  return change as Asked<Settings, Change>
}

const lane = { id: 'wt-1', subTask: 'ACME-2', pr: 'S1·1', branch: 'widget', base: 'main', state: 'building' }

test('a change that breaks the schema is refused and nothing is stored', async () => {
  const { core, commits } = fakeCore()
  const change = { command: 'upsert', payload: { ...lane, state: 'almost' } }

  const changing = changeRun(asked(core, SETTINGS, change))

  await expect(changing).rejects.toThrow('nothing was stored')
  expect(commits).toHaveLength(0)
})

test('a valid change is written against the version that was read', async () => {
  const { core, commits } = fakeCore()

  await changeRun(asked(core, SETTINGS, { command: 'upsert', payload: lane }))

  expect(commits[0]).toMatchObject({ writes: [{ key: 'ACME-1', expects: 0 }] })
})

test('the old store is never changed', async () => {
  const { core } = fakeCore()
  const settings = { ...SETTINGS, source: 'old-store' as const }

  const changing = changeRun(asked(core, settings, { command: 'upsert', payload: lane }))

  await expect(changing).rejects.toThrow('old Forge')
})
