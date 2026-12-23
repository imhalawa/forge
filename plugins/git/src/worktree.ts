import { existsSync, realpathSync } from 'node:fs'
import { join } from 'node:path'

import { Problem } from '../../../packages/sdk/src'
import { commitOf, fetchIfRemote } from './branches'
import { addressOf, checkedName, insideFolder } from './folder'
import { git, gitLine, tryGit } from './git'
import { unpushedCount } from './workspace'
import { readStatus } from './status'

const WORKTREE_LINE = 'worktree '

export const mainFolder = async (folder: string): Promise<string> => {
  const listed = await git(folder, ['worktree', 'list', '--porcelain'])
  const [first = ''] = listed.split('\n')
  return first.slice(WORKTREE_LINE.length)
}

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
  if (ahead !== '0') throw new Problem('refused', `The branch ${branch} already has work of its own.`)
}

export const prepareWorktree = async ({ folder, worktreeFolder, branch, base }: NewWorktree) => {
  checkedName(branch)
  checkedName(base)
  await git(folder, ['check-ref-format', '--branch', branch])

  const main = await mainFolder(folder)
  const target = insideFolder(main, join(worktreeFolder, branch))
  if (existsSync(target)) throw new Problem('refused', `${target} is already there.`)

  await fetchIfRemote(main, base)
  const baseCommit = await commitOf(main, base)
  if (!baseCommit) throw new Problem('refused', `There is no commit or branch named ${base}.`)

  await checkReusable(main, branch, baseCommit)
  await git(main, ['worktree', 'add', '--no-track', '-B', branch, '--', target, baseCommit])
  return { address: addressOf(target), folder: target, baseCommit }
}

const reasonToKeep = async (folder: string, main: string): Promise<string | undefined> => {
  if (realpathSync(folder) === realpathSync(main)) return 'This is the main working folder, which is never removed.'

  const status = await readStatus(folder)
  if (status.length > 0) return `It has ${status.length} changed files.`

  const unpushed = await unpushedCount(folder)
  if (unpushed > 0) return `It has ${unpushed} commits that are not on origin.`
  return undefined
}

export const cleanWorktree = async (folder: string) => {
  const main = await mainFolder(folder)
  const reason = await reasonToKeep(folder, main)
  if (reason) return { isRemoved: false, reason }

  const removed = await tryGit(main, ['worktree', 'remove', '--', folder])
  if (removed.exitCode !== 0) return { isRemoved: false, reason: removed.stderr.trim() }
  return { isRemoved: true }
}
