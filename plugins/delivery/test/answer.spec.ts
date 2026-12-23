import type { Asked } from '@imhalawa/forge-sdk'
import { expect, test } from 'bun:test'

import answerQuestion, { type Answer } from '../src/commands/answer-question'
import { openQuestions } from '../src/domain/question'
import type { Lane } from '../src/domain/run'
import { rowsOf } from '../src/queries/read-tree-rows'
import type { Settings } from '../src/settings'
import { run, SETTINGS } from './fixtures'
import { madeUpCore } from './made-up-core'

const READY: Partial<Lane> = { state: 'call', prUrl: 'https://github.com/acme/acme-api/pull/7' }

const answered = async (lane: Partial<Lane>, answer: string, answers = {}) => {
  const given = run(lane)
  const { context, asked, record } = madeUpCore(given.record, answers)
  const [question] = openQuestions(given)
  const input = { question: question!.id, answer }
  await answerQuestion({ ...context, address: 'delivery:ACME-1', input } as Asked<Settings, Answer>)
  return { asked, lane: record().lanes[0]! }
}

test('a part that is ready has a button that merges the commit it is at', async () => {
  const [row] = rowsOf(run(READY), 'ACME-2', SETTINGS)
  expect(row!.actions).toMatchObject([{ label: 'Merge', request: 'answer-question', address: 'delivery:ACME-1' }])

  let merged: unknown
  const merge = { 'read-change': () => ({ headCommit: 'abc' }), 'merge-change': (given: object) => { merged = given } }
  const { lane } = await answered(READY, 'Merge', merge)
  expect(merged).toMatchObject({ address: 'github:acme/acme-api/7', input: { headCommit: 'abc' } })
  expect(lane.state).toBe('merged')
})

test('a merge that is refused leaves the question open', async () => {
  const refusing = { 'read-change': () => ({ headCommit: 'abc' }) }
  await expect(answered(READY, 'Merge', refusing)).rejects.toThrow('merge-change')
})

test('a held part has no merge button', () => {
  const held = run(READY)
  held.record.plan!.prs[0]!.hold = 'wait for the release'
  expect(openQuestions(held)).toEqual([])
})

test('trying again and dropping need no agent', async () => {
  const finding = { summary: 'It failed' }
  expect((await answered({ state: 'stopped', stoppedFrom: 'queue', finding }, 'Try again')).lane.state).toBe('pending')
  expect((await answered({ state: 'stopped', prClosed: true, finding }, 'Drop it')).lane.state).toBe('dropped')
  expect((await answered({ state: 'stopped', finding }, 'Use blue')).lane.state).toBe('stopped')
})
