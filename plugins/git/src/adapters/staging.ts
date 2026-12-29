import { Problem } from '@imhalawa/forge-sdk'

import { readChanges } from './changed-files'
import { insideFolder } from './folder-address'
import { git } from './git-program'

type Request = {
  folder: string
  dataFolder: string
  path: string
  version: string
}

export const FILE_CHANGED = 'This file changed since you looked. Read it again, then approve it.'

export const stageFile = async ({ folder, dataFolder, path, version }: Request): Promise<void> => {
  insideFolder(folder, path)

  const files = await readChanges({ folder, dataFolder, path })
  const file = files.find(candidate => candidate.path === path)
  if (!file || file.version !== version) throw new Problem('changed', FILE_CHANGED)

  if (file.isStaged !== true) await git(folder, ['--literal-pathspecs', 'add', '--', path])
}
