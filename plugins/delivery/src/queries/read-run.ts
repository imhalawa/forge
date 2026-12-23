import type { Asked } from '@imhalawa/forge-sdk'

import { openQuestions } from '../domain/question'
import type { Settings } from '../settings'
import { findRun } from '../store/runs'

export const forAgents = true

export default async ({ core, address }: Asked<Settings>) => {
  const run = await findRun(core, address)
  if (!run) return undefined
  return { key: run.key, record: run.record, questions: openQuestions(run) }
}
