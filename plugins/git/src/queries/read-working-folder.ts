import type { Asked } from '@imhalawa/forge-sdk'

import { findFolder } from '../adapters/folder-address'
import { readWorkingFolder as readFolder } from '../adapters/working-folder'
import type { Settings } from '../settings'

export const forAgents = true

export default async ({ address, settings }: Asked<Settings>) => {
  const folder = await findFolder(address)
  return folder ? readFolder(folder, settings) : undefined
}
