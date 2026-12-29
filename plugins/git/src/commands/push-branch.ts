import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, flag, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { currentBranch, headCommit, remoteDefaultBranch } from '../adapters/branches'
import { checkedName, folderOf } from '../adapters/folder-address'
import { git } from '../adapters/git-program'
import { commit } from '../domain/shapes'
import type { Settings } from '../settings'

export const about = 'Pushes the branch to origin.'
export const input = fields({}, { isRebased: { ...flag, description: 'Set to true after a rebase. Pushes with '
  + '--force-with-lease.' } })
export const output = commit
export const forAgents = true

type Input = ValueOf<typeof input>

export const pushFrom = async (folder: string, settings: Settings, isRebased: boolean) => {
  const branch = await currentBranch(folder)
  if (!branch) throw new Problem('refused', 'No branch is checked out (detached HEAD). Check out a branch, then push.')
  checkedName(branch)

  const onRemote = await remoteDefaultBranch(folder)
  const isUnknown = !onRemote && !settings.defaultBranch
  if (isUnknown) throw new Problem('refused', 'Could not find the default branch of origin, so nothing was pushed. '
    + 'Set "Default branch" in the Git settings.')
  if (branch === onRemote || branch === settings.defaultBranch) {
    throw new Problem('refused', `${branch} is the default branch. Forge never pushes to it.`)
  }

  const lease = isRebased ? ['--force-with-lease'] : []
  const reference = `refs/heads/${branch}:refs/heads/${branch}`
  await git(folder, ['push', ...lease, '--set-upstream', 'origin', reference])
  return { commit: await headCommit(folder) }
}

export default async ({ address, input, settings }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  return pushFrom(folder, settings, input.isRebased === true)
}
