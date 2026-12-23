import type { Asked } from '@imhalawa/forge-sdk'

import { drawnTree } from '../domain/tree-shapes'
import type { Settings } from '../settings'
import { viewTree } from './read-tree'

export const about = 'The rows of the Work page.'
export const output = drawnTree
export const timeoutSeconds = 20

const WORK_VIEW = 'tree:work'

export default ({ address, core, settings }: Asked<Settings>) => {
  if (address !== WORK_VIEW) return undefined
  return viewTree(core, settings)
}
