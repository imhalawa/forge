import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { commitOf, fetchIfRemote } from '../adapters/branches'
import { addressOf, checkedName, folderOf, insideFolder } from '../adapters/folder-address'
import { git, gitLine } from '../adapters/git-program'
import { mainFolder } from '../adapters/worktrees'
import type { Settings } from '../settings'

export const about = 'Creates a worktree on a new branch, starting from a base branch or commit.'
export const input = fields({
  branch: { ...text, description: 'New branch name.' },
  base: { ...text, description: 'Branch or commit to start from.' },
})
export const output = fields({ address: text, folder: text, baseCommit: text })
export const forAgents = true

type Input = ValueOf<typeof input>

type NewWorktree = {
  folder: string
  worktreeFolder: string
  branch: string
  base: string
}

const checkReusable = async (folder: string, branch: string, baseCommit: string): Promise<void> => {
  const reference = `refs/heads/${branch}`
  if (!(await commitOf(folder, reference))) return

  const ahead = await gitLine(folder, ['rev-list', '--count', `${baseCommit}..${reference}`])
  if (ahead !== '0') throw new Problem('refused', `The branch ${branch} already has commits that are not in the base.`)
}

export const makeWorktree = async ({ folder, worktreeFolder, branch, base }: NewWorktree) => {
  checkedName(branch)
  checkedName(base)
  await git(folder, ['check-ref-format', '--branch', branch])

  const main = await mainFolder(folder)
  const target = insideFolder(main, join(worktreeFolder, branch))
  if (existsSync(target)) throw new Problem('refused', `${target} already exists.`)

  await fetchIfRemote(main, base)
  const baseCommit = await commitOf(main, base)
  if (!baseCommit) throw new Problem('refused', `There is no commit or branch named ${base}.`)

  await checkReusable(main, branch, baseCommit)
  await git(main, ['worktree', 'add', '--no-track', '-B', branch, '--', target, baseCommit])
  return { address: addressOf(target), folder: target, baseCommit }
}

export default async (asked: Asked<Settings, Input>) => {
  const { address, input, settings } = asked
  const folder = await folderOf(address)
  const { worktreeFolder } = settings
  return makeWorktree({ folder, worktreeFolder, branch: input.branch, base: input.base })
}
