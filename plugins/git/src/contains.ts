import { Problem } from '../../../packages/sdk/src'
import { commitOf, defaultBranch } from './branches'
import { checkedName } from './folder'
import { complaintOf, tryGit } from './git'
import type { Settings } from './types'

const NOT_CONTAINED = 1

export const isContained = async (folder: string, settings: Settings, commit: string, branch?: string) => {
  checkedName(commit)

  const wanted = branch ?? (await defaultBranch(folder, settings))
  if (!wanted) throw new Problem('refused', 'The default branch is unknown. Name a branch.')
  checkedName(wanted)

  const remote = `origin/${wanted}`
  const target = (await commitOf(folder, remote)) ? remote : wanted

  const result = await tryGit(folder, ['merge-base', '--is-ancestor', commit, target])
  if (result.exitCode > NOT_CONTAINED) throw new Problem('refused', complaintOf(result))
  return { isContained: result.exitCode === 0 }
}
