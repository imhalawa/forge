import type { CoreEvent, PluginContext } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { followRunsWith } from '../store/followed-runs'

export default async ({ address }: CoreEvent, context: PluginContext<Settings>): Promise<void> => {
  if (!address) return
  const links = await context.core.links({ to: address, names: ['deploy.runs'] })
  await followRunsWith(context, links.map(link => link.from))
}
