import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { rulesFor } from '../adapters/rule-files'
import type { Settings } from '../settings'

export const forAgents = true

export default ({ input, settings }: Asked<Settings, InputOf<'read-coding-rules'>>) => {
  const rules = rulesFor(input.path, settings.ownRules)
  return rules && { rules }
}
