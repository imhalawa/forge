import type { Asked } from '@imhalawa/forge-sdk'

import { folderOf } from '../adapters/folder-address'
import { stageFile as stageInFolder } from '../adapters/staging'
import type { Settings } from '../settings'

type Staging = {
  path: string
  version: string
  isStaged: boolean
}

export const stageFile = async ({ address, input, dataFolder }: Asked<Settings, Staging>) => {
  const folder = await folderOf(address)
  const { path, version, isStaged } = input
  await stageInFolder({ folder, dataFolder, path, version, isStaged })
  return {}
}
