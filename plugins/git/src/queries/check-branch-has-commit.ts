import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, flag, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { commitOf, defaultBranch } from '../adapters/branches'
import { checkedName, folderOf } from '../adapters/folder-address'
import { complaintOf, tryGit } from '../adapters/git-program'
import type { Settings } from '../settings'

export const about = 'Checks whether a branch contains a commit.'
export const input = fields({ commit: text }, { branch: text })
export const output = fields({ isContained: flag })

type Input = ValueOf<typeof input>

const NOT_CONTAINED = 1

export const isContained = async (folder: string, settings: Settings, commit: string, branch?: string) => {
  checkedName(commit)

  const wanted = branch ?? (await defaultBranch(folder, settings))
  if (!wanted) throw new Problem('refused', 'Could not find the default branch. Pass a branch name.')
  checkedName(wanted)

  const remote = `origin/${wanted}`
  const target = (await commitOf(folder, remote)) ? remote : wanted

  const result = await tryGit(folder, ['merge-base', '--is-ancestor', commit, target])
  if (result.exitCode > NOT_CONTAINED) throw new Problem('refused', complaintOf(result))
  return { isContained: result.exitCode === 0 }
}

export default async (asked: Asked<Settings, Input>) => {
  const { address, input, settings } = asked
  const folder = await folderOf(address)
  return isContained(folder, settings, input.commit, input.branch)
}
