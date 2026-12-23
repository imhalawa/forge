import { git } from './git-program'

const WORKTREE_LINE = 'worktree '

export const mainFolder = async (folder: string): Promise<string> => {
  const listed = await git(folder, ['worktree', 'list', '--porcelain'])
  const [first = ''] = listed.split('\n')
  return first.slice(WORKTREE_LINE.length)
}
