import type { Asked, Core } from '@imhalawa/forge-sdk'

import type { ChangedFile } from '../domain/changed-file'
import type { Settings } from '../settings'
import { readDiff } from './diff-reader'
import { folderOf } from './folder-address'
import { stageFile } from './staging'
import { readWorkingFolder } from './working-folder'

type Branch = {
  branch: string
  base?: string
}

export type ReviewedFolder = {
  core: Core
  folder: string
  readFiles: () => Promise<ChangedFile[]>
  readWhole: (path: string) => Promise<ChangedFile | undefined>
  readBranch: () => Promise<Branch>
  stage: (path: string, version: string) => Promise<void>
}

export const reviewedFolder = async (asked: Asked<Settings>): Promise<ReviewedFolder> => {
  const { core, settings, dataFolder, address } = asked
  const folder = await folderOf(address)
  return {
    core,
    folder,
    readFiles: async () => {
      const { files } = await readDiff({ folder, dataFolder })
      return files
    },
    readWhole: async path => {
      const { files } = await readDiff({ folder, dataFolder, path, isWhole: true })
      return files.find(file => file.path === path)
    },
    readBranch: () => readWorkingFolder(folder, settings),
    stage: (path, version) => stageFile({ folder, dataFolder, path, version, isStaged: true }),
  }
}
