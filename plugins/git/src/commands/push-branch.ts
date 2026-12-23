import type { InputOf } from '@imhalawa/forge-catalog'
import { type Asked, Problem } from '@imhalawa/forge-sdk'

import { currentBranch, headCommit, remoteDefaultBranch } from '../adapters/branches'
import { checkedName, folderOf } from '../adapters/folder-address'
import { git } from '../adapters/git-program'
import type { Settings } from '../settings'

export const pushFrom = async (folder: string, settings: Settings, isRebased: boolean) => {
  const branch = await currentBranch(folder)
  if (!branch) throw new Problem('refused', 'No branch is checked out, so there is nothing to push.')
  checkedName(branch)

  const onRemote = await remoteDefaultBranch(folder)
  const isUnknown = !onRemote && !settings.defaultBranch
  if (isUnknown) throw new Problem('refused', 'The default branch of origin is unknown, so nothing is pushed.')
  if (branch === onRemote || branch === settings.defaultBranch) {
    throw new Problem('refused', `${branch} is the default branch, which is never pushed to.`)
  }

  const lease = isRebased ? ['--force-with-lease'] : []
  const reference = `refs/heads/${branch}:refs/heads/${branch}`
  await git(folder, ['push', ...lease, '--set-upstream', 'origin', reference])
  return { commit: await headCommit(folder) }
}

export default async ({ address, input, settings }: Asked<Settings, InputOf<'push-branch'>>) => {
  const folder = await folderOf(address)
  return pushFrom(folder, settings, input.isRebased === true)
}
