import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, oneOf, text } from '@imhalawa/forge-sdk/shapes'

import { readFacts } from '../adapters/change-facts'
import { readGoneBuilds } from '../adapters/gone-sessions'
import { withTrackerTickets } from '../adapters/tracker-tickets'
import { nextActions } from '../domain/next-actions'
import type { Settings } from '../settings'
import { findRun } from '../store/runs'

export const about = 'The next actions of a delivery, and who does each: Forge, an agent or you.'
export const output = fields({
  steps: list(fields({ who: oneOf('forge', 'agent', 'you'), about: text }, { part: text, skill: text })),
})
export const forAgents = true

export default async ({ core, settings, address }: Asked<Settings>) => {
  const run = await findRun(core, address)
  if (!run) return undefined

  const record = await withTrackerTickets(core, run.record, settings)
  const facts = await readFacts(core, record, settings)
  const goneBuilds = await readGoneBuilds(core, record)
  return { steps: nextActions({ ...run, record }, facts, settings, goneBuilds) }
}
