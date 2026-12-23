export type Side = 'old' | 'new'

export type Comment = {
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

export type KeptComment = Comment & {
  selected?: string
}

export type ChangedFile = {
  path: string
  state: string
  additions?: number
  deletions?: number
  isStaged?: boolean
  version?: string
  patch?: string
}
