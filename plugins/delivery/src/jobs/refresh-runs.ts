import type { PluginContext } from '@imhalawa/forge-sdk'

import { readOldRuns } from '../adapters/old-runs'
import type { Settings } from '../settings'
import { syncLinks } from '../store/run-links'
import { copyRuns } from '../store/runs'

export const everySeconds = 15

export default async ({ core, settings }: PluginContext<Settings>): Promise<void> => {
  if (settings.source === 'old-store') await copyRuns(core, readOldRuns())
  await syncLinks(core, settings)
}
