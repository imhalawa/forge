import type { Asked } from '@imhalawa/forge-sdk'

import { readDiff as readFolderDiff } from '../adapters/diff-reader'
import { folderOf } from '../adapters/folder-address'
import type { Settings } from '../settings'

type Question = {
  base?: string
  path?: string
}

export const readDiff = async ({ address, input, dataFolder }: Asked<Settings, Question>) => {
  const folder = await folderOf(address)
  return readFolderDiff({ folder, dataFolder, base: input.base, path: input.path })
}
