import { expect, test } from 'bun:test'

import type { Asked, Core } from '@imhalawa/forge-sdk'
import { problemsOf } from '@imhalawa/forge-sdk/json-schema'

import changeRun from '../src/commands/change-run'
import type { RunChanges } from '../src/domain/run-commands/apply-changes'
import { RUN_CHANGES } from '../src/domain/run-changes'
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

const asked = (core: Core, settings: Settings, input: RunChanges): Asked<Settings, RunChanges> => {
  const change = { core, settings, address: 'delivery:ACME-1', input }
  return change as Asked<Settings, RunChanges>
}

const lane = { id: 'wt-1', subTask: 'ACME-2', pr: 'S1·1', branch: 'widget', base: 'main', state: 'building' }

test('a change that breaks the schema is refused and nothing is stored', async () => {
  const { core, commits } = fakeCore()
  const change = { lane: { ...lane, state: 'almost' } }

  const changing = changeRun(asked(core, SETTINGS, change))

  await expect(changing).rejects.toThrow('nothing was stored')
  expect(commits).toHaveLength(0)
})

test('a valid change is written against the version that was read', async () => {
  const { core, commits } = fakeCore()

  await changeRun(asked(core, SETTINGS, { lane }))

  expect(commits[0]).toMatchObject({ writes: [{ key: 'ACME-1', expects: 0 }] })
})

test('a wrong field is named', () => {
  const problems = problemsOf({ changeLane: { id: 'wt-1', changes: { stat: 'review' } } }, RUN_CHANGES)

  expect(problems).toEqual(['$.changeLane.changes.stat: is not a field forge knows'])
  expect(problemsOf({ changePart: { pr: 'S1·1', changes: { hold: null } } }, RUN_CHANGES)).toEqual([])
})
