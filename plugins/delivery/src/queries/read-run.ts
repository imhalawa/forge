import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { openQuestions } from '../domain/question'
import { question } from '../domain/shapes'
import type { Settings } from '../settings'
import { findRun } from '../store/runs'

export const about = 'The delivery of one ticket: its plan, parts and open questions.'
export const output = fields({ key: text, record: anything }, { questions: list(question) })
export const forAgents = true

export default async ({ core, address }: Asked<Settings>) => {
  const run = await findRun(core, address)
  if (!run) return undefined
  return { key: run.key, record: run.record, questions: openQuestions(run) }
}
