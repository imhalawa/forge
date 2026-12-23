import type { CoreEvent, PluginContext } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { changeReviewedLane } from '../store/reviewed-lanes'

export default ({ address }: CoreEvent, context: PluginContext<Settings>): Promise<void> =>
  changeReviewedLane(context, address, 'building')
