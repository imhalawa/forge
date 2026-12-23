import type { CoreEvent, PluginContext } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { followRunsWith } from '../store/followed-runs'

export default async ({ address }: CoreEvent, context: PluginContext<Settings>): Promise<void> => {
  if (address) await followRunsWith(context, [address])
}
