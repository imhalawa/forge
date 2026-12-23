import { Problem } from '@imhalawa/forge-sdk'

import { hasStaged } from '../domain/file-status'
import { readChanges } from './changed-files'
import { insideFolder } from './folder-address'
import { git } from './git-program'
import { readStatus } from './git-status'

type Request = {
  folder: string
  dataFolder: string
  path: string
  version: string
  isStaged: boolean
}

export const FILE_CHANGED = 'This file changed since you looked. Read it again, then stage it.'

export const stageFile = async ({ folder, dataFolder, path, version, isStaged }: Request): Promise<void> => {
  insideFolder(folder, path)

  const files = await readChanges({ folder, dataFolder, path })
  const file = files.find(candidate => candidate.path === path)
  if (!file || file.version !== version) throw new Problem('changed', FILE_CHANGED)

  const [entry] = await readStatus(folder, [path])
  if (isStaged) {
    if (file.isStaged !== true) await git(folder, ['--literal-pathspecs', 'add', '--', path])
    return
  }
  if (entry && hasStaged(entry)) await git(folder, ['--literal-pathspecs', 'restore', '--staged', '--', path])
}
