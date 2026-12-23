import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { headCommit } from '../adapters/branches'
import { folderOf } from '../adapters/folder-address'
import { git } from '../adapters/git-program'
import { readStatus } from '../adapters/git-status'
import { checkMessage } from '../domain/commit-message'
import { hasStaged } from '../domain/file-status'
import type { Settings } from '../settings'

export const commitStaged = async (folder: string, message: string, key?: string) => {
  checkMessage(message, key)

  const status = await readStatus(folder)
  if (!status.some(hasStaged)) throw new Problem('refused', 'Nothing is staged, so there is nothing to commit.')

  await git(folder, ['commit', '-m', message])
  return { commit: await headCommit(folder) }
}

export default async (asked: Asked<Settings, InputOf<'commit-staged-files'>>) => {
  const folder = await folderOf(asked.address)
  return commitStaged(folder, asked.input.message, asked.input.key)
}
