import { action, anything, fields, flag, list, number, oneOf, read, text } from './shapes'

const file = fields(
  { path: text, state: oneOf('added', 'changed', 'deleted', 'renamed') },
  { from: text, additions: number, deletions: number, isStaged: flag, version: text, patch: text, isBinary: flag },
)
const commit = fields({ commit: text })

export const codeContracts = [
  read('read-working-folder', 'The state of one working folder.', {
    output: fields(
      { folder: text, branch: text, commit: text },
      { base: text, baseCommit: text, repository: text, staged: number, unstaged: number, unpushed: number },
    ),
  }),
  read('read-diff', 'The changed files of a working folder.', {
    input: fields({}, { path: text, base: text }),
    output: fields({ files: list(file) }, { base: text, isCut: flag }),
    timeoutSeconds: 30,
  }),
  read('check-branch-has-commit', 'Whether a commit is part of a branch.', {
    input: fields({ commit: text }, { branch: text }),
    output: fields({ isContained: flag }),
  }),
  action('open-in-editor', 'Opens a file or folder in the editor.', {
    input: fields({}, { path: text, line: number }),
    output: anything,
  }),
  action('prepare-worktree', 'Makes a worktree on a new branch.', {
    input: fields({ branch: text, base: text }),
    output: fields({ address: text, folder: text, baseCommit: text }),
  }),
  action('stage-file', 'Stages or unstages one file, when it is still the version that was looked at.', {
    input: fields({ path: text, version: text, isStaged: flag }),
    output: anything,
  }),
  action('commit-staged-files', 'Commits exactly what is staged.', {
    input: fields({ message: text }, { key: text }),
    output: commit,
  }),
  action('rebase-branch', 'Rebases, and undoes itself at the first conflict.', {
    input: fields({ onto: text }, { from: text }),
    output: fields({ isDone: flag }, { commit: text, conflicts: list(text) }),
  }),
  action('push-branch', 'Pushes the branch to origin.', {
    input: fields({}, { isRebased: flag }),
    output: commit,
  }),
  action('remove-worktree', 'Removes a worktree that holds nothing unsaved.', {
    output: fields({ isRemoved: flag }, { reason: text }),
  }),
]
