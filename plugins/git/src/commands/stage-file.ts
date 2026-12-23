import type { Asked } from '@imhalawa/forge-sdk'
import { anything, fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { folderOf } from '../adapters/folder-address'
import { stageFile as stageInFolder } from '../adapters/staging'
import type { Settings } from '../settings'

export const about = 'Stages or unstages one file, when it is still the version that was looked at.'
export const input = fields({ path: text, version: text, isStaged: flag })
export const output = anything

type Input = ValueOf<typeof input>

export default async ({ address, input, dataFolder }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  const { path, version, isStaged } = input
  await stageInFolder({ folder, dataFolder, path, version, isStaged })
  return {}
}
