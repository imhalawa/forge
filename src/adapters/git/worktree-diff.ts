import type { DiffFile } from '../../kit/components/diff/types'

export type RunGit = (argv: string[], init?: { env?: Record<string, string> }) => Promise<{ exitCode: number; stdout: string; stderr: string; isStdoutTruncated?: boolean }>
export type FileDiff = { diff: string; note: string }

const DIFF_LIMIT = 70_000
const HUNK_START = '\n@@ '
const BINARY_LINE = '\nBinary files '
const PLAIN_DIFF = ['diff', 'HEAD', '--no-renames', '--no-ext-diff', '--no-textconv', '--no-color']

export const TOO_LARGE = 'Too large to show here. Open it in the editor.'
export const BINARY = 'A binary file. Open it in the editor.'
export const NO_LINES = 'No lines to show: an empty file, or only its mode changed.'
export const NO_CHANGES = 'This file has no changes any more.'
export const ONLY_STAGED = 'Staged, but the file itself no longer has this change.'

const git = async (run: RunGit, worktree: string, argv: string[], index?: string) => {
  const result = await run(['git', '--literal-pathspecs', '--no-optional-locks', '-C', worktree, ...argv], index ? { env: { GIT_INDEX_FILE: index } } : undefined)
  if (result.exitCode !== 0) throw new Error(result.stderr.trim().split('\n')[0] || `git ${argv[0]} failed`)
  return result
}

const copyIndexWithNewFiles = async (run: RunGit, worktree: string, copy: string) => {
  const { stdout } = await git(run, worktree, ['rev-parse', '--path-format=absolute', '--git-path', 'index'])
  const copied = await run(['cp', '-fp', stdout.trimEnd(), copy])
  if (copied.exitCode !== 0) throw new Error(copied.stderr.trim())
  await git(run, worktree, ['add', '--intent-to-add', '--all'], copy)
}

const stagedOf = (inIndex: string, inWorktree: string): DiffFile['staged'] =>
  inIndex === ' ' || inIndex === '?' ? 'none' : inWorktree === ' ' ? 'all' : 'part'

const statusOf = (codes: string): DiffFile['status'] =>
  codes.includes('D') ? 'deleted' : codes.includes('A') || codes === '??' ? 'added' : 'modified'

export const readFiles = async (run: RunGit, worktree: string, copy: string): Promise<DiffFile[]> => {
  const status = await git(run, worktree, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'])
  await copyIndexWithNewFiles(run, worktree, copy)
  const counted = await git(run, worktree, [...PLAIN_DIFF, '--numstat', '-z'], copy)
  const counts = new Map(counted.stdout.split('\0').filter(Boolean).map(entry => {
    const [additions = '', deletions = '', ...path] = entry.split('\t')
    return [path.join('\t'), { additions: Number(additions) || 0, deletions: Number(deletions) || 0 }]
  }))
  return status.stdout.split('\0').filter(Boolean).map(entry => {
    const path = entry.slice(3)
    return { path, status: statusOf(entry.slice(0, 2)), staged: stagedOf(entry[0]!, entry[1]!), ...(counts.get(path) ?? { additions: 0, deletions: 0 }) }
  }).sort((first, second) => (first.path < second.path ? -1 : 1))
}

export const readDiff = async (run: RunGit, worktree: string, copy: string, file: DiffFile | undefined): Promise<FileDiff> => {
  if (!file) return { diff: '', note: NO_CHANGES }
  const { stdout, isStdoutTruncated } = await git(run, worktree, [...PLAIN_DIFF, '--', file.path], copy)
  if (isStdoutTruncated || JSON.stringify(stdout).length > DIFF_LIMIT) return { diff: '', note: TOO_LARGE }
  if (stdout.includes(HUNK_START)) return { diff: stdout, note: '' }
  if (stdout.includes(BINARY_LINE)) return { diff: '', note: BINARY }
  return { diff: '', note: stdout ? NO_LINES : file.staged === 'none' ? NO_CHANGES : ONLY_STAGED }
}

export const toggleStaged = async (run: RunGit, worktree: string, file: DiffFile): Promise<void> => {
  await git(run, worktree, file.staged === 'all' ? ['restore', '--staged', '--', file.path] : ['add', '--', file.path])
}
