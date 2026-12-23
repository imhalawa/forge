import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { headCommit } from '../adapters/branches'
import { folderOf } from '../adapters/folder-address'
import { git } from '../adapters/git-program'
import { readStatus } from '../adapters/git-status'
import { checkMessage } from '../domain/commit-message'
import { hasStaged } from '../domain/file-status'
import { commit } from '../domain/shapes'
import type { Settings } from '../settings'

export const about = 'Commits exactly what is staged.'
export const input = fields({ message: text }, { key: text })
export const output = commit

type Input = ValueOf<typeof input>

export const commitStaged = async (folder: string, message: string, key?: string) => {
  checkMessage(message, key)

  const status = await readStatus(folder)
  if (!status.some(hasStaged)) throw new Problem('refused', 'Nothing is staged, so there is nothing to commit.')

  await git(folder, ['commit', '-m', message])
  return { commit: await headCommit(folder) }
}

export default async (asked: Asked<Settings, Input>) => {
  const folder = await folderOf(asked.address)
  return commitStaged(folder, asked.input.message, asked.input.key)
}
