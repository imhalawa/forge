export type Settings = {
  worktreeFolder: string
  editor?: string
  defaultBranch?: string
}

export type FileState = 'added' | 'changed' | 'deleted' | 'renamed'

export type ChangedFile = {
  path: string
  state: FileState
  additions: number
  deletions: number
  isStaged?: boolean
  version: string
  patch?: string
  isBinary: boolean
}
