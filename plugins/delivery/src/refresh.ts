import type { Core } from '@imhalawa/forge-sdk'
import { syncLinks } from './links'
import { copyRuns, readOldRuns } from './old-store'
import type { Settings } from './types'

export const refresh = async (core: Core, settings: Settings): Promise<void> => {
  if (settings.source === 'old-store') await copyRuns(core, readOldRuns())
  await syncLinks(core, settings)
}
