import type { Settings } from '../settings'
import { git, gitLine, tryGit } from './git-program'

const REMOTE_PREFIX = 'origin/'
const REMOTE_HEAD = /^ref: refs\/heads\/(\S+)\s+HEAD$/mu

export const currentBranch = async (folder: string): Promise<string | undefined> => {
  const head = await tryGit(folder, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
  return head.exitCode === 0 ? head.stdout.trim() : undefined
}

export const remoteDefaultBranch = async (folder: string): Promise<string | undefined> => {
  const listed = await tryGit(folder, ['ls-remote', '--symref', 'origin', 'HEAD'])
  return REMOTE_HEAD.exec(listed.stdout)?.[1]
}

export const defaultBranch = async (folder: string, settings: Settings): Promise<string | undefined> => {
  if (settings.defaultBranch) return settings.defaultBranch

  const head = await tryGit(folder, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])
  if (head.exitCode === 0) return head.stdout.trim().slice(REMOTE_PREFIX.length)
  return remoteDefaultBranch(folder)
}

export const commitOf = async (folder: string, name: string): Promise<string | undefined> => {
  const found = await tryGit(folder, ['rev-parse', '--verify', '--quiet', `${name}^{commit}`])
  return found.exitCode === 0 ? found.stdout.trim() : undefined
}

export const headCommit = (folder: string): Promise<string> => gitLine(folder, ['rev-parse', 'HEAD'])

export const fetchIfRemote = async (folder: string, name: string): Promise<void> => {
  if (!name.startsWith(REMOTE_PREFIX)) return

  const branch = name.slice(REMOTE_PREFIX.length)
  await git(folder, ['fetch', 'origin', '--', branch])
}
