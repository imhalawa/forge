import { expect, test } from 'bun:test'

import { tidyRegistry } from '../../src/scripts/registry-tidy'
import { registryProblems } from '../../src/scripts/schema'
import { apply, connect, show } from '../../src/server/store'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const LANE = { id: 'wt-1', subTask: 'PROJ-2', pr: 'S1·1', branch: 'PROJ-1-add-queue', base: 'main', state: 'building' }
const PLAN = {
  parent: { key: 'PROJ-1', title: '[Widget] Retire the old card readers', type: 'story' },
  prs: [{ pr: 'S1·1', subTask: 'PROJ-2', name: 'Add the queue', title: 'Add the payment queue', base: 'main' }],
}

test('a registry that keeps the contract has no problems', () => {
  expect(registryProblems({ parent: null, maxLanes: 4, plan: PLAN, lanes: [LANE], verify: { 0: 'passed' } })).toEqual([])
})

test('a title starting with a ticket key, an unknown field, a value outside the fixed set and a missing field are each named', () => {
  const problems = registryProblems({
    plan: { ...PLAN, prs: [{ ...PLAN.prs[0], title: '[PROJ-1] PROJ-2: Add the payment queue' }], parent: { ...PLAN.parent, type: 'epic' } },
    lanes: [{ ...LANE, phase: 'review', state: 'thinking' }, { id: 'wt-2' }],
  })
  expect(problems).toEqual(expect.arrayContaining([
    expect.stringContaining('$.plan.prs[0].title'),
    expect.stringContaining('$.plan.parent.type'),
    '$.lanes[0].phase: is not a field forge knows',
    expect.stringContaining('$.lanes[0].state'),
    '$.lanes[1].subTask: is required',
  ]))
})

test('a write that breaks the schema is refused whole and names the field', () => {
  const database = connect(mkdtempSync(join(tmpdir(), 'forge-schema-')))
  apply(database, 'PROJ-1', 'set-plan', null, PLAN)
  expect(() => apply(database, 'PROJ-1', 'upsert', null, { ...LANE, phase: 'review' })).toThrow('$.lanes[0].phase: is not a field forge knows')
  expect(show(database, 'PROJ-1').lanes).toEqual([])
})

test('the one-time tidy brings old drift into the contract without losing what it meant', () => {
  const tidied = tidyRegistry({
    plan: {
      prs: [
        { pr: 'S1·1', subTask: 'PROJ-2', base: 'main', title: '[PROJ-1] PROJ-2: Run the queue in testing' },
        { pr: 'S2·1', subTask: 'PROJ-3', base: 'main', title: 'PROJ-3 Keep ids in payment events' },
      ],
      done: [{ criterion: 'It holds', by: 'you', how: ['Open the console', 'Check the queue'] }],
    },
    lanes: [
      { ...LANE, phase: 'review', notesRead: 1, notes: 'Based on the split' },
      { ...LANE, id: 'wt-2', pr: 'S2·1', dependsOn: ['S1·1'], notes: null },
    ],
    verify: { 0: { state: 'holds', at: '2026-12-09T14:10:00Z' }, 1: { state: 'pending' }, 2: 'failed' },
  })
  expect(registryProblems(tidied)).toEqual([])
  expect((tidied.plan as { prs: { title: string }[] }).prs.map(row => row.title)).toEqual(['Run the queue in testing', 'Keep ids in payment events'])
  expect((tidied.lanes as Record<string, unknown>[])[0]).toEqual({ ...LANE, notes: [{ kind: 'note', text: 'Based on the split' }] })
  expect((tidied.lanes as Record<string, unknown>[])[1]?.dependsOn).toEqual(['wt-1'])
  expect(tidied.verify).toEqual({ 0: 'passed', 2: 'failed' })
})
