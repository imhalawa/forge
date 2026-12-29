import type { Asked } from '@imhalawa/forge-sdk'
import { fields, number, text } from '@imhalawa/forge-sdk/shapes'

import { findFolder } from '../adapters/folder-address'
import { readWorkingFolder as readFolder } from '../adapters/working-folder'
import type { Settings } from '../settings'

export const about = 'The branch, head commit and change counts of one working folder.'
export const output = fields(
  { folder: text, branch: text, commit: text },
  {
    base: text, baseCommit: text, repository: text,
    staged: number, unstaged: number, unpushed: number, changedAt: number,
  },
)
export const timeoutSeconds = 30
export const forAgents = true

export default async ({ address, settings }: Asked<Settings>) => {
  const folder = await findFolder(address)
  return folder ? readFolder(folder, settings) : undefined
}
