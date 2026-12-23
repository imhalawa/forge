export type Settings = {
  model: string
  permissionMode: string
  program: string
  folderAddress: string
}

export type AgentState = 'working' | 'waiting' | 'idle' | 'gone'

export type Session = {
  state: AgentState
  since: number
  seenAt: number
  isReported: boolean
  follows: string[]
  note?: string
  title?: string
  folder?: string
}

export type MessageKind = 'message' | 'tool'

export type Message = {
  id: number
  kind: MessageKind
  text: string
  input?: unknown
  problem?: string
}
