import type { Asked } from '@imhalawa/forge-sdk'

import { readFacts } from '../adapters/change-facts'
import { withTrackerTickets } from '../adapters/tracker-tickets'
import { nextActions } from '../domain/next-actions'
import type { Settings } from '../settings'
import { findRun } from '../store/runs'

export const forAgents = true

export default async ({ core, settings, address }: Asked<Settings>) => {
  const run = await findRun(core, address)
  if (!run) return undefined

  const record = await withTrackerTickets(core, run.record, settings)
  const facts = await readFacts(core, record, settings)
  return { steps: nextActions({ ...run, record }, facts, settings) }
}
