import { git, nulList } from './git'
import type { FileState } from './types'

const PATH_START = 3
const UNTRACKED = '??'

export type StatusEntry = {
  path: string
  inIndex: string
  inFolder: string
}

export const readStatus = async (folder: string, paths: string[] = []): Promise<StatusEntry[]> => {
  const options = ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames']
  const output = await git(folder, ['--literal-pathspecs', ...options, '--', ...paths])

  return nulList(output).map(entry => ({
    path: entry.slice(PATH_START),
    inIndex: entry.charAt(0),
    inFolder: entry.charAt(1),
  }))
}

export const hasStaged = ({ inIndex }: StatusEntry): boolean => inIndex !== ' ' && inIndex !== '?'

export const hasUnstaged = ({ inFolder }: StatusEntry): boolean => inFolder !== ' '

export const stagedFlag = (entry: StatusEntry | undefined): boolean | undefined => {
  if (!entry || !hasStaged(entry)) return false
  return hasUnstaged(entry) ? undefined : true
}

export const stateOf = (letters: string): FileState => {
  if (letters.includes('D')) return 'deleted'
  if (letters.includes('A') || letters === UNTRACKED) return 'added'
  return 'changed'
}
