export type Tone = 'neutral' | 'active' | 'good' | 'bad' | 'attention'

export type CommandAction = {
  label: string
  command: string
  icon?: string
  address?: string
  input?: unknown
  confirm?: string
}

export type NodeAction = CommandAction | { label: string; open: string; icon?: string }

export type Count = { text: string; icon?: string; label?: string }
export type Person = { name: string; url?: string; state?: string }

export type RowNode = {
  label: string
  icon?: string
  state?: string
  tone?: Tone
  url?: string
  note?: string
  counts?: Count[]
  actions?: NodeAction[]
  people?: Person[]
  rows?: RowNode[]
}

export type DrawnNode = {
  address: string
  node: RowNode
  isOld?: boolean
  isReference?: boolean
  children?: DrawnNode[]
}
