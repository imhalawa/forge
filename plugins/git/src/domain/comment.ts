export type Side = 'old' | 'new'

export type Reply = {
  id: string
  from: 'you' | 'agent'
  text: string
  at: number
}

export type ThreadState = 'waiting' | 'working' | 'answered' | 'resolved'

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
  state?: ThreadState
  replies?: Reply[]
  problem?: string
}

export const isToSend = ({ isSent, isSuggested }: Comment): boolean => !isSent && !isSuggested

export type KeptComment = Comment & {
  selected?: string
}
