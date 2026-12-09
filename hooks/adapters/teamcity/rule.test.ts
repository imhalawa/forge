import { expect, test } from 'claude-code/testing'

import { cellOf, deployFacet, type Build, type Merge } from './rule'

const MERGE: Merge = { sha: 'm1', at: Date.parse('2026-12-01T10:00:00Z') }
const MIN = 60_000
const build = (over: Partial<Build>): Build => ({ id: '1', number: '7', state: 'finished', status: 'SUCCESS', revision: 'm1', url: 'https://tc/7', ...over })
// `contains` says which revisions descend from the merge commit.
const after = (...revs: string[]) => async (_sha: string, rev: string) => revs.includes(rev)
const cell = (builds: Build[], now = MERGE.at + 5 * MIN, contains = after()) => cellOf(builds, MERGE, contains, now)

test('a finished successful build at the merge commit is done, with its number and link', async () => {
  expect(await cell([build({})])).toEqual({ state: 'done', build: { number: '7', url: 'https://tc/7' } })
})

test('a later build that descends from the merge commit carries it too', async () => {
  expect((await cell([build({ revision: 'm2', number: '8' })], undefined, after('m2'))).state).toBe('done')
})

test('a build that ran before the merge does not carry it', async () => {
  expect((await cell([build({ revision: 'm0' })])).state).toBe('pending')
})

test('a build that runs, or waits in the queue, is running or queued', async () => {
  expect((await cell([build({ state: 'running', status: undefined })])).state).toBe('running')
  expect((await cell([build({ state: 'queued', status: undefined, revision: undefined, queuedAt: MERGE.at + MIN })])).state).toBe('queued')
})

test('a queued build with no revision that was queued before the merge does not count', async () => {
  expect((await cell([build({ state: 'queued', status: undefined, revision: undefined, queuedAt: MERGE.at - MIN })])).state).toBe('pending')
})

test('a failed build that carries the merge is failed, unless a retry runs or an earlier one succeeded', async () => {
  const failed = build({ status: 'FAILURE', number: '9' })
  expect((await cell([failed])).state).toBe('failed')
  expect((await cell([build({ state: 'running', status: undefined, number: '10' }), failed])).state).toBe('running')
  expect((await cell([failed, build({ number: '8' })])).state).toBe('done')
})

test('nothing carries it: pending at first, waiting after half an hour', async () => {
  expect((await cell([], MERGE.at + 29 * MIN)).state).toBe('pending')
  expect((await cell([], MERGE.at + 31 * MIN)).state).toBe('waiting')
})

test('a queued or running build keeps it from being called forgotten', async () => {
  expect((await cell([build({ state: 'running', status: undefined })], MERGE.at + 60 * MIN)).state).toBe('running')
})

test('the facet has each track and each environment in order', async () => {
  const facet = await deployFacet(
    [{ name: 'api', envs: { testing: [build({})], acceptance: [], production: [] } }],
    MERGE, after(), MERGE.at + MIN)
  expect(facet).toEqual({ tracks: [{ name: 'api', env: {
    testing: { state: 'done', build: { number: '7', url: 'https://tc/7' } }, acceptance: { state: 'pending' }, production: { state: 'pending' } } }] })
  expect(Object.keys(facet.tracks[0]!.env)).toEqual(['testing', 'acceptance', 'production'])
})
