import { type Asked, Problem } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { recordRun, type Run } from '../store/test-runs'

export const recordTestResults = async ({ input, core, settings }: Asked<Settings, Run>) => {
  const totals = await recordRun(core, input, settings.outcomes)
  if (totals) return totals
  throw new Problem('refused', 'No test results were found in the file or the output.')
}
