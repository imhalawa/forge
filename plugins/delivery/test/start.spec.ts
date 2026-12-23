import { expect, test } from 'bun:test'

import type { Lane, PlanRow } from '../src/domain/run'
import startWaitingParts from '../src/jobs/start-waiting-parts'
import { run } from './fixtures'
import { madeUpCore } from './made-up-core'

const part = (pr: string, more: Partial<PlanRow> = {}): PlanRow => ({
  pr, subTask: 'ACME-2', name: `Add Widget ${pr.slice(1)}`, repo: '/acme/acme-api', base: 'main', ...more,
})

const planned = (prs: PlanRow[], lanes: Lane[] = [], maxLanes = 4) =>
  run({}, { plan: { prs }, lanes, maxLanes }).record

const made: { branch: string; base: string }[] = []
const briefs: string[] = []
const answers = {
  'prepare-worktree': ({ input }: { input?: unknown }) => {
    const { branch } = input as { branch: string; base: string }
    made.push(input as { branch: string; base: string })
    return { folder: `/acme/${branch}`, baseCommit: 'abc' }
  },
  'start-session': ({ input }: { input?: unknown }) => {
    briefs.push((input as { brief: string }).brief)
    return { address: 'claude:one' }
  },
}

test('a ready part gets a worktree and a session, up to the free slots', async () => {
  const rows = [part('S1·1', { criteria: ['Widgets show'] }), part('S2·1')]
  const { context, record, asked } = madeUpCore(planned(rows, [], 1), answers)
  await startWaitingParts(context)
  await startWaitingParts(context)

  expect(asked).toEqual(['prepare-worktree', 'start-session'])
  expect(made.at(-1)).toEqual({ branch: 'ACME-1-add-widget-1-1', base: 'origin/main' })
  expect(briefs.at(-1)).toContain('0. Widgets show')
  expect(record().lanes).toMatchObject([
    { id: 'wt-1', state: 'building', baseSha: 'abc', runner: { kind: 'session', id: 'claude:one' } },
  ])
})

test('a stacked part waits until the one below it has a pull request', async () => {
  const below = { id: 'wt-1', pr: 'S1·1', subTask: 'ACME-2', state: 'review', branch: 'ACME-1-below' }
  const rows = [part('S1·1'), part('S1·2', { dependsOn: ['S1·1'] })]

  const early = madeUpCore(planned(rows, [below]), answers)
  await startWaitingParts(early.context)
  expect(early.asked).toEqual([])

  const prUrl = 'https://github.com/acme/acme-api/pull/7'
  const ready = madeUpCore(planned(rows, [{ ...below, state: 'ci', prUrl }]), answers)
  await startWaitingParts(ready.context)
  expect(made.at(-1)!.base).toBe('ACME-1-below')
  expect(ready.record().lanes[1]).toMatchObject({ id: 'wt-2', base: 'ACME-1-below', dependsOn: ['wt-1'] })
})

test('a start that fails or was cut off asks you, and starts nothing twice', async () => {
  const refused = madeUpCore(planned([part('S1·1')]))
  await startWaitingParts(refused.context)
  await startWaitingParts(refused.context)
  expect(refused.asked).toEqual(['prepare-worktree'])
  expect(refused.record().lanes[0]).toMatchObject({ state: 'stopped', finding: { options: ['Try again'] } })

  const cutOff = { id: 'wt-1', pr: 'S1·1', subTask: 'ACME-2', state: 'building', runner: null }
  const again = madeUpCore(planned([part('S1·1')], [cutOff]), answers)
  await startWaitingParts(again.context)
  expect(again.record().lanes[0]!.state).toBe('stopped')
})

test('nothing starts by itself unless you turned it on', async () => {
  const { context, asked } = madeUpCore(planned([part('S1·1')]), answers)
  await startWaitingParts({ ...context, settings: { ...context.settings, startsBuilding: false } })
  expect(asked).toEqual([])
})
