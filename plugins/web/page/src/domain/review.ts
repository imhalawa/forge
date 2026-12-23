export type ReviewFile = {
  path: string
  state: string
  additions?: number
  deletions?: number
  isStaged?: boolean
  version?: string
}

export type Side = 'old' | 'new'

export type ReviewComment = {
  id: string
  path: string
  text: string
  line?: number
  endLine?: number
  code?: string
  side?: Side
  version?: string
  isSent?: boolean
  isOutdated?: boolean
}

export type Review = {
  files: ReviewFile[]
  comments: ReviewComment[]
  isApproved?: boolean
  base?: string
  branch?: string
}

export type Diff = {
  files: { path: string; patch?: string; isBinary?: boolean }[]
  isCut?: boolean
}

export type Writing = {
  path: string
  line: number
  endLine?: number
  code?: string
  side: Side
  id?: string
  text: string
}
