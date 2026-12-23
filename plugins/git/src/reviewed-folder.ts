import { type Asked, type Core } from '@imhalawa/forge-sdk'
import { readDiff } from './diff'
import { stageFile } from './stage'
import type { ChangedFile, Settings } from './types'
import { readWorkspace } from './workspace'

type Branch = {
  branch: string
  base?: string
}

export type ReviewedFolder = {
  core: Core
  folder: string
  readFiles: () => Promise<ChangedFile[]>
  readBranch: () => Promise<Branch>
  stage: (path: string, version: string) => Promise<void>
}

export const reviewedFolder = (folder: string, asked: Asked<Settings>): ReviewedFolder => {
  const { core, settings, dataFolder } = asked
  return {
    core,
    folder,
    readFiles: async () => {
      const { files } = await readDiff({ folder, dataFolder })
      return files
    },
    readBranch: () => readWorkspace(folder, settings),
    stage: (path, version) => stageFile({ folder, dataFolder, path, version, isStaged: true }),
  }
}
