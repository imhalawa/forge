import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { headCommit } from '../adapters/branches'
import { git } from '../adapters/git-program'
import { readStatus } from '../adapters/git-status'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import { checkMessage } from '../domain/commit-message'
import { hasStaged } from '../domain/file-status'
import { commit } from '../domain/shapes'
import type { Settings } from '../settings'
import { isApproved } from '../store/approvals'

export const about = 'Commits exactly what is staged, once the user approved it.'
export const input = fields({ message: text }, { key: text })
export const output = commit
export const forAgents = true

type Input = ValueOf<typeof input>

export const commitStaged = async (folder: string, message: string, key?: string) => {
  checkMessage(message, key)

  const status = await readStatus(folder)
  if (!status.some(hasStaged)) throw new Problem('refused', 'Nothing is staged, so there is nothing to commit.')

  await git(folder, ['commit', '-m', message])
  return { commit: await headCommit(folder) }
}

export const checkApproved = async (reviewed: ReviewedFolder): Promise<void> => {
  const files = await reviewed.readFiles()
  const isAnyStaged = files.some(file => file.isStaged !== false)
  if (!isAnyStaged || (await isApproved(reviewed, files))) return
  throw new Problem('refused', 'The user did not approve these files. Ask for a review first.')
}

export default async (asked: Asked<Settings, Input>) => {
  const reviewed = await reviewedFolder(asked)
  await checkApproved(reviewed)
  return commitStaged(reviewed.folder, asked.input.message, asked.input.key)
}
