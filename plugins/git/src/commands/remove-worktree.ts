import type { Asked } from '@imhalawa/forge-sdk'
import { realpathSync } from 'node:fs'
import { fields, flag, text } from '@imhalawa/forge-sdk/shapes'

import { folderOf } from '../adapters/folder-address'
import { tryGit } from '../adapters/git-program'
import { readStatus } from '../adapters/git-status'
import { unpushedCount } from '../adapters/working-folder'
import { mainFolder } from '../adapters/worktrees'
import type { Settings } from '../settings'

export const about = 'Removes a worktree that has no uncommitted changes and no unpushed commits.'
export const output = fields({ isRemoved: flag }, { reason: text })
export const forAgents = true

const reasonToKeep = async (folder: string, main: string): Promise<string | undefined> => {
  if (realpathSync(folder) === realpathSync(main)) return 'This is the main working folder, which is never removed.'

  const status = await readStatus(folder)
  if (status.length > 0) return `Files with uncommitted changes: ${status.length}.`

  const unpushed = await unpushedCount(folder)
  if (unpushed > 0) return `Unpushed commits: ${unpushed}.`
  return undefined
}

export const removeCleanWorktree = async (folder: string) => {
  const main = await mainFolder(folder)
  const reason = await reasonToKeep(folder, main)
  if (reason) return { isRemoved: false, reason }

  const removed = await tryGit(main, ['worktree', 'remove', '--', folder])
  if (removed.exitCode !== 0) return { isRemoved: false, reason: removed.stderr.trim() }
  return { isRemoved: true }
}

export default async ({ address }: Asked<Settings>) => {
  const folder = await folderOf(address)
  return removeCleanWorktree(folder)
}
