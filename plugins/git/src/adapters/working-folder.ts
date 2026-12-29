import { statSync } from 'node:fs'
import { join } from 'node:path'

import { hasStaged, hasUnstaged } from '../domain/file-status'
import type { Settings } from '../settings'
import { commitOf, defaultBranch, headCommit } from './branches'
import { gitLine, tryGit } from './git-program'
import { readStatus } from './git-status'

const REPOSITORY_PARTS = -2
const GIT_SUFFIX = /\.git\/?$/u
const PART_SEPARATOR = /[/:]/u

const repositoryOf = (originUrl: string): string | undefined => {
  const path = originUrl.replace(GIT_SUFFIX, '')
  const parts = path.split(PART_SEPARATOR).filter(Boolean)
  return parts.slice(REPOSITORY_PARTS).join('/') || undefined
}

export const unpushedCount = async (folder: string): Promise<number> => {
  const count = await gitLine(folder, ['rev-list', '--count', 'HEAD', '--not', '--remotes=origin'])
  return Number(count)
}

const changedAt = (folder: string, paths: string[]): number =>
  Math.max(0, ...paths.map(path => statSync(join(folder, path), { throwIfNoEntry: false })?.mtimeMs ?? 0))

const baseOf = async (folder: string, settings: Settings) => {
  const base = await defaultBranch(folder, settings)
  if (!base) return {}

  const remote = await commitOf(folder, `origin/${base}`)
  const tip = remote ?? (await commitOf(folder, base))
  if (!tip) return { base }

  const shared = await tryGit(folder, ['merge-base', 'HEAD', tip])
  return { base, baseCommit: shared.stdout.trim() || undefined }
}

export const readWorkingFolder = async (folder: string, settings: Settings) => {
  const branch = await gitLine(folder, ['rev-parse', '--abbrev-ref', 'HEAD'])
  const commit = await headCommit(folder)
  const origin = await tryGit(folder, ['remote', 'get-url', 'origin'])
  const status = await readStatus(folder)

  return {
    folder,
    branch,
    commit,
    ...(await baseOf(folder, settings)),
    repository: repositoryOf(origin.stdout.trim()),
    staged: status.filter(hasStaged).length,
    unstaged: status.filter(hasUnstaged).length,
    changedAt: changedAt(folder, status.map(entry => entry.path)),
    unpushed: await unpushedCount(folder),
  }
}
