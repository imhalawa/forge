import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { folderOf } from '../adapters/folder-address'
import { stageFile as stageInFolder } from '../adapters/staging'
import type { Settings } from '../settings'

export default async ({ address, input, dataFolder }: Asked<Settings, InputOf<'stage-file'>>) => {
  const folder = await folderOf(address)
  const { path, version, isStaged } = input
  await stageInFolder({ folder, dataFolder, path, version, isStaged })
  return {}
}
