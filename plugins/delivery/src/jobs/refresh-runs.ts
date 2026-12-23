import type { Core } from '@imhalawa/forge-sdk'

import { readOldRuns } from '../adapters/old-runs'
import type { Settings } from '../settings'
import { syncLinks } from '../store/run-links'
import { copyRuns } from '../store/runs'

export const refreshRuns = async (core: Core, settings: Settings): Promise<void> => {
  if (settings.source === 'old-store') await copyRuns(core, readOldRuns())
  await syncLinks(core, settings)
}
