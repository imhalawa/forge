import { expect, test } from 'bun:test'

import { nextActions } from '../src/domain/next-actions'
import type { Run } from '../src/domain/run'
import { run, SETTINGS } from './fixtures'

const steps = (given: Run, facts = new Map()) =>
  nextActions(given, facts, SETTINGS).map(({ who, skill }) => [who, skill])

test('a ticket without sub-tasks is planned', () => {
  expect(steps({ key: 'ACME-1', record: { lanes: [] } })).toEqual([['agent', 'plan']])
})

test('a built change is ready for your review', () => {
  expect(steps(run({ state: 'review' }))).toEqual([['you', 'ship']])
})

test('a pull request merged outside Forge is recorded by Forge', () => {
  const url = 'https://github.com/acme/acme-api/pull/7'
  const open = run({ state: 'open', prUrl: url })

  expect(steps(open, new Map([[url, { state: 'merged' }]]))).toEqual([['forge', undefined]])
})

test('a held change is not offered for merging', () => {
  const held = run({ state: 'call' })
  held.record.plan!.prs[0]!.hold = 'wait'

  expect(steps(held)).toEqual([['forge', undefined]])
})

test('a live ticket checks its criteria before cleaning up', () => {
  const criterion = { criterion: 'Widgets are listed', by: 'forge' }
  const plan = { prs: [{ pr: 'S1·1', subTask: 'ACME-2' }], done: [criterion] }
  const live = run({ state: 'merged' }, { plan, deploy: { 'ACME-2': { production: 'done' } } })

  expect(steps(live)).toEqual([['agent', 'verify']])

  live.record.verify = { 0: 'passed' }
  expect(steps(live)).toEqual([['agent', 'cleanup']])
})
