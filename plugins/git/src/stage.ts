import { Problem } from '../../../packages/sdk/src'
import { readChanges } from './changes'
import { insideFolder } from './folder'
import { git } from './git'
import { hasStaged, readStatus } from './status'

export const FILE_CHANGED = 'This file changed since you looked. Read it again, then stage it.'

type Request = {
  folder: string
  dataFolder: string
  path: string
  version: string
  isStaged: boolean
}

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
