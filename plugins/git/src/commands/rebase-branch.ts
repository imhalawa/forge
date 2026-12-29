import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { existsSync } from 'node:fs'
import { fields, flag, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { commitOf, fetchIfRemote, headCommit } from '../adapters/branches'
import { checkedName, folderOf } from '../adapters/folder-address'
import { complaintOf, git, gitLine, nulList, tryGit } from '../adapters/git-program'
import type { Settings } from '../settings'

export const about = 'Rebases the branch. On a conflict it aborts and returns the conflicted files.'
export const input = fields(
  { onto: { ...text, description: 'Branch or commit to rebase onto, such as origin/main.' } },
  { from: { ...text, description: 'Only move the commits after this commit or branch.' } },
)
export const output = fields({ isDone: flag }, { commit: text, conflicts: list(text) })
export const forAgents = true

type Input = ValueOf<typeof input>

const REBASE_STATES = ['rebase-merge', 'rebase-apply']

const isRebasing = async (folder: string): Promise<boolean> => {
  const paths = REBASE_STATES.map(name => gitLine(folder, ['rev-parse', '--path-format=absolute', '--git-path', name]))
  const found = await Promise.all(paths)
  return found.some(path => existsSync(path))
}

const conflictsIn = async (folder: string): Promise<string[]> => {
  const output = await git(folder, ['diff', '--name-only', '--diff-filter=U', '-z'])
  return nulList(output)
}

const checkedCommit = async (folder: string, name: string): Promise<void> => {
  checkedName(name)
  if (await commitOf(folder, name)) return
  throw new Problem('refused', `There is no commit or branch named ${name}.`)
}

const undoStashConflict = async (folder: string, before: string): Promise<void> => {
  await git(folder, ['reset', '--hard', before])
  await git(folder, ['stash', 'pop', '--index'])
}

export const rebaseOnto = async (folder: string, onto: string, from?: string) => {
  checkedName(onto)
  if (await isRebasing(folder)) throw new Problem('refused', 'A rebase is already in progress in this folder. '
    + 'Finish or abort it first.')
  if ((await conflictsIn(folder)).length > 0) throw new Problem('refused', 'This folder has unresolved conflicts. '
    + 'Resolve them first.')

  await fetchIfRemote(folder, onto)
  await checkedCommit(folder, onto)
  if (from) await checkedCommit(folder, from)

  const before = await headCommit(folder)
  const range = from ? ['--onto', onto, from] : [onto]
  const result = await tryGit(folder, ['rebase', '--autostash', ...range])

  if (result.exitCode !== 0) {
    const conflicts = await conflictsIn(folder)
    if (await isRebasing(folder)) await git(folder, ['rebase', '--abort'])
    if (conflicts.length === 0) throw new Problem('refused', complaintOf(result))
    return { isDone: false, conflicts }
  }

  const conflicts = await conflictsIn(folder)
  if (conflicts.length > 0) {
    await undoStashConflict(folder, before)
    return { isDone: false, conflicts }
  }
  return { isDone: true, commit: await headCommit(folder) }
}

export default async ({ address, input }: Asked<Settings, Input>) => {
  const folder = await folderOf(address)
  return rebaseOnto(folder, input.onto, input.from)
}
