import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'
import { anything, fields, mapOf, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { readDiff } from '../adapters/diff-reader'
import { folderOf } from '../adapters/folder-address'
import { stageFile } from '../adapters/staging'
import { approvalProblem, type Versions } from '../domain/approval'
import type { Settings } from '../settings'
import { saveApproval } from '../store/approvals'

export const about = 'Stages the files the user approved, so they can be committed.'
export const input = fields({ versions: mapOf(text) })
export const output = anything

type Input = ValueOf<typeof input>

type Folder = {
  core: Core
  folder: string
  dataFolder: string
}

export const allowCommit = async ({ core, folder, dataFolder }: Folder, versions: Versions) => {
  const { files } = await readDiff({ folder, dataFolder })
  const problem = approvalProblem(files, versions)
  if (problem) throw new Problem('changed', problem)

  for (const [path, version] of Object.entries(versions)) {
    await stageFile({ folder, dataFolder, path, version })
  }
  await saveApproval(core, folder, versions)
  return {}
}

export default async ({ address, input, core, dataFolder }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  return allowCommit({ core, folder, dataFolder }, input.versions)
}
