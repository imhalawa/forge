import { expect, test } from 'bun:test'

import type { ChangeFacts } from '../src/domain/change'
import { followedLane } from '../src/domain/followed-part'
import type { Lane } from '../src/domain/run'
import followWork from '../src/jobs/follow-work'
import reviewApproved from '../src/listeners/review-approved'
import { updateRun } from '../src/store/runs'
import { run, SETTINGS } from './fixtures'
import { madeUpCore } from './made-up-core'

const FIRST = 'https://github.com/acme/acme-api/pull/7'
const SECOND = 'https://github.com/acme/acme-web/pull/8'
const lane = (state: string): Lane => ({ id: 'wt-1', pr: 'S1·1', subTask: 'ACME-2', state, prUrl: FIRST })

const passed = { state: 'passed' }
const READY: ChangeFacts = { state: 'open', mergeable: true, missing: [], checks: [passed] }

test.each<[string, ChangeFacts, string]>([
  ['open', { state: 'open' }, 'open'],
  ['open', { state: 'open', checks: [passed, { state: 'waiting' }] }, 'ci'],
  ['ci', { state: 'open', checks: [passed, { state: 'failed' }] }, 'failed'],
  ['fixed', { state: 'open', checks: [{ state: 'failed' }] }, 'fixed'],
  ['ci', { state: 'open', checks: [passed], missing: ['An approval is missing'] }, 'passed'],
  ['ci', { state: 'open', checks: [passed], reviews: [{ state: 'approved' }], missing: ['It is a draft'] }, 'approved'],
  ['ci', READY, 'call'],
  ['building', READY, 'building'],
  ['changes', { state: 'open', checks: [{ state: 'failed' }] }, 'changes'],
  ['building', { state: 'merged' }, 'merged'],
  ['merged', { state: 'closed' }, 'merged'],
])('a part that is %s, with these facts, becomes the last word', (before, facts, after) => {
  expect(followedLane(lane(before), facts).state).toBe(after)
})

test('a closed pull request asks once, and goes on when it is opened again', () => {
  const closed = followedLane(lane('ci'), { state: 'closed' })
  expect(closed).toMatchObject({ state: 'stopped', prClosed: true, stoppedFrom: 'ci' })
  expect(followedLane(closed, { state: 'closed' })).toEqual(closed)
  expect(followedLane(closed, READY)).toMatchObject({ state: 'call', prClosed: false, finding: null })
})

const merged = (deployed: Record<string, string>) => {
  const parts = [{ pr: 'S1·1', subTask: 'ACME-2' }, { pr: 'S1·2', subTask: 'ACME-2' }]
  const second = { ...lane('open'), id: 'wt-2', pr: 'S1·2', prUrl: SECOND }
  const { record } = run({ state: 'open', prUrl: FIRST }, { plan: { prs: parts } })
  record.lanes.push(second)

  const links = ['github:acme/acme-api/7', 'github:acme/acme-web/8']
    .map(from => ({ from, name: 'deploy.runs', to: `teamcity:${from}` }))
  const steps = (state: string) => SETTINGS.environments.map(environment => ({ environment, state }))
  return madeUpCore(record, {
    'read-change': () => ({ state: 'merged' }),
    'read-deploy': ({ address = '' }) => ({ steps: steps(deployed[address] ?? 'pending') }),
  }, links)
}

test('a sub-task is live only when each of its pull requests is deployed', async () => {
  const half = merged({ 'teamcity:github:acme/acme-api/7': 'done' })
  await followWork(half.context)
  expect(half.record().lanes.map(({ state }) => state)).toEqual(['merged', 'merged'])
  expect(half.record().deploy).toEqual({ 'ACME-2': { testing: 'pending', production: 'pending' } })

  const all = merged({ 'teamcity:github:acme/acme-api/7': 'done', 'teamcity:github:acme/acme-web/8': 'done' })
  await followWork(all.context)
  expect(all.record().deploy).toEqual({ 'ACME-2': { testing: 'done', production: 'done' } })
})

test('a pull request without a pipeline needs no deploy', async () => {
  const links = [{ from: 'github:acme/acme-api/7', name: 'deploy.not-needed', to: 'github:acme/acme-api/7' }]
  const { context, record } = madeUpCore(run({ state: 'merged', prUrl: FIRST }).record, {}, links)

  await followWork(context)
  expect(record().deploy).toEqual({ 'ACME-2': { testing: 'done', production: 'done' } })
})

test('two changes at the same time are both kept', async () => {
  const { context, record } = madeUpCore(run({}).record)
  const change = (pr: string) =>
    updateRun(context.core, 'ACME-1', current => ({ ...current, lanes: [...current.lanes, { ...lane('open'), pr }] }))

  await Promise.all([change('S2·1'), change('S3·1')])
  expect(record().lanes).toHaveLength(3)
})

test('your approval is seen only on a part that is in review', async () => {
  const event = { id: 1, name: 'review-approved', address: 'git:/acme/one', data: {}, by: 'review', at: 1 }
  for (const [before, after] of [['review', 'approved'], ['building', 'building']] as const) {
    const { context, record } = madeUpCore(run({ state: before, worktree: '/acme/one' }).record)
    await reviewApproved(event, context)
    expect(record().lanes[0]!.state).toBe(after)
  }
})

test('facts about one pull request never land on the one that replaced it while they were read', async () => {
  const stored = madeUpCore(run({ state: 'open', prUrl: FIRST }).record, {
    'read-change': async () => {
      await updateRun(stored.context.core, 'ACME-1', current => ({
        ...current,
        lanes: current.lanes.map(before => ({ ...before, prUrl: SECOND })),
      }))
      return { state: 'merged' }
    },
  })

  await followWork(stored.context)

  expect(stored.record().lanes[0]).toMatchObject({ prUrl: SECOND, state: 'open' })
})
