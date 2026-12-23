import { Problem } from '../../../packages/sdk/src'
import { headCommit, remoteDefaultBranch } from './branches'
import { checkedName } from './folder'
import { git, tryGit } from './git'
import type { Settings } from './types'

export const currentBranch = async (folder: string): Promise<string | undefined> => {
  const head = await tryGit(folder, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
  return head.exitCode === 0 ? head.stdout.trim() : undefined
}

export const pushBranch = async (folder: string, settings: Settings, isRebased: boolean) => {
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
