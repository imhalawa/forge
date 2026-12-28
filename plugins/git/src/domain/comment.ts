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
  isSuggested?: boolean
}

export const isToSend = ({ isSent, isSuggested }: Comment): boolean => !isSent && !isSuggested

export type KeptComment = Comment & {
  selected?: string
}
