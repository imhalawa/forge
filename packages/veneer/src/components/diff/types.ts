export type DiffSide = 'old' | 'new'

export type DiffView = 'unified' | 'split'

export type DiffFile = {
  path: string
  status: 'added' | 'modified' | 'deleted' | 'renamed'
  additions: number
  deletions: number
  staged: 'none' | 'part' | 'all'
}

export type DiffComment = { id: string; path: string; side: DiffSide; start: number; end: number; text: string; isOutdated: boolean }

/** What the terminal posts: read it in a `ui.message` hook, and check it as input. */
export type DiffMessage =
  | { kind: 'open' | 'stage'; path: string }
  /** `code` is what the lines held when the person began to write, so a later change to them shows. */
  | { kind: 'comment'; path: string; side: DiffSide; start: number; end: number; code: string; text: string }
  | { kind: 'discard'; id: string }
  | { kind: 'send' | 'editor' }

export type DiffProps = {
  id: string
  files: DiffFile[]
  /** The open file's path, and its own unified diff. */
  path: string
  diff: string
  /** Shown in place of the lines, such as for a binary file. */
  note?: string
  comments: DiffComment[]
  /** Asked before the comments are sent. */
  sendQuestion: string
  /** Terminal: how many rows the viewer fills. */
  rows: number
  /** Terminal: every wheel step so far, added up, as a mod reads them from `ui.scroll`. */
  wheel?: number
}
