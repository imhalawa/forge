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
