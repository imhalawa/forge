import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import { readDiff as readFolderDiff } from '../adapters/diff-reader'
import { folderOf } from '../adapters/folder-address'
import type { Settings } from '../settings'

export const forAgents = true

export default async ({ address, input, dataFolder }: Asked<Settings, InputOf<'read-diff'>>) => {
  const folder = await folderOf(address)
  return readFolderDiff({ folder, dataFolder, base: input.base, path: input.path })
}
