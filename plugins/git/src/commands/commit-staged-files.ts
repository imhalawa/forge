import { type Asked, type Core, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { headCommit } from '../adapters/branches'
import { readDiff } from '../adapters/diff-reader'
import { folderOf } from '../adapters/folder-address'
import { git } from '../adapters/git-program'
import { readStatus } from '../adapters/git-status'
import { checkMessage } from '../domain/commit-message'
import { hasStaged } from '../domain/file-status'
import { commit } from '../domain/shapes'
import type { Settings } from '../settings'
import { isApproved } from '../store/approvals'

export const about = 'Commits exactly what is staged, once the user approved it.'
export const input = fields({ message: text }, { key: { ...text, description: 'Ticket key that the commit subject '
  + 'must start with.' } })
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

export const checkApproved = async (core: Core, folder: string, dataFolder: string): Promise<void> => {
  const { files } = await readDiff({ folder, dataFolder })
  const isAnyStaged = files.some(file => file.isStaged !== false)
  if (!isAnyStaged || (await isApproved(core, folder, files))) return
  throw new Problem('refused', 'The user has not approved the staged files. Ask the user to review them first.')
}

export default async ({ address, input, core, dataFolder }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  await checkApproved(core, folder, dataFolder)
  return commitStaged(folder, input.message, input.key)
}
