import type { Asked } from '@imhalawa/forge-sdk'

import { rulesFor } from '../adapters/rule-files'
import type { Settings } from '../settings'

export const readCodingRules = ({ input, settings }: Asked<Settings, { path: string }>) => {
  const rules = rulesFor(input.path, settings.ownRules)
  return rules && { rules }
}
