type MessageKind = 'message' | 'tool'

export type Message = {
  id: number
  kind: MessageKind
  text: string
  input?: unknown
  problem?: string
}
