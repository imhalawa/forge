import { expect, test } from 'bun:test'

import type { Core } from '@imhalawa/forge-sdk'

import { withTrackerTickets } from '../src/adapters/tracker-tickets'
import type { RunRecord } from '../src/domain/run'
import { SETTINGS } from './fixtures'

const UNREAD = { key: 'ACME-3', title: 'Unread', status: 'To Do' }
const TASKS = [{ key: 'ACME-2', title: 'Old title', status: 'To Do' }, UNREAD]
const RECORD: RunRecord = { lanes: [], plan: { prs: [], tasks: TASKS } }

const coreWith = (requestMany: () => Promise<unknown[]>) => ({ requestMany }) as unknown as Core

test('the title and status of a ticket come from its tracker, not from the run', async () => {
  const ticket = { title: 'New title', status: 'Done' }
  const core = coreWith(async () => [{ address: 'jira:ACME-2', value: ticket }, { address: 'jira:ACME-3' }])

  const { plan } = await withTrackerTickets(core, RECORD, SETTINGS)

  expect(plan?.tasks).toEqual([{ key: 'ACME-2', ...ticket }, UNREAD])
})

test('the run still answers when no tracker does', async () => {
  const core = coreWith(() => Promise.reject(new Error('no tracker')))

  expect(await withTrackerTickets(core, RECORD, SETTINGS)).toEqual(RECORD)
})
