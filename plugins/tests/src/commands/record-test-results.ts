import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { totals } from '../domain/shapes'
import type { Settings } from '../settings'
import { recordRun, type Run } from '../store/test-runs'

export const about = 'Reads a result file, or the output of a test command, and keeps the results.'
export const input = fields({ folder: text }, { file: text, command: text, output: text })
export const output = fields(totals)

export default async ({ input, core, settings }: Asked<Settings, Run>) => {
  const totals = await recordRun(core, input, settings.outcomes)
  if (totals) return totals
  throw new Problem('refused', 'No test results were found in the file or the output.')
}
