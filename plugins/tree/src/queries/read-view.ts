import type { Asked } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { viewTree } from './read-tree'

const WORK_VIEW = 'tree:work'

export default ({ address, core, settings }: Asked<Settings>) => {
  if (address !== WORK_VIEW) return undefined
  return viewTree(core, settings)
}
