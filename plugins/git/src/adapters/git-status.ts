import type { StatusEntry } from '../domain/file-status'
import { git, nulList } from './git-program'

const PATH_START = 3

export const readStatus = async (folder: string, paths: string[] = []): Promise<StatusEntry[]> => {
  const options = ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames']
  const output = await git(folder, ['--literal-pathspecs', ...options, '--', ...paths])

  return nulList(output).map(entry => ({
    path: entry.slice(PATH_START),
    inIndex: entry.charAt(0),
    inFolder: entry.charAt(1),
  }))
}
