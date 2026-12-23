import type { PluginContext } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { syncLinks } from '../store/run-links'

export const everySeconds = 15

export default async ({ core, settings }: PluginContext<Settings>): Promise<void> => {
  await syncLinks(core, settings)
}
