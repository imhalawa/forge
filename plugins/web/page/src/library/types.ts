export type Tone = 'neutral' | 'active' | 'good' | 'bad' | 'attention'

export type NodeAction = {
  label: string
  contract: string
  icon?: string
  address?: string
  input?: unknown
  confirm?: string
}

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

export type Manifest = {
  id: string
  name: string
  version: string
  description: string
  author: { name: string; url?: string }
  icon: string
  uses: { programs: string[]; websites: string[] }
  runsIn?: string
  views?: { id: string; title: string; icon: string }[]
  offers: string[]
  asks?: string[]
  sends?: string[]
  listensTo?: string[]
  agentTools?: string[]
}

export type SettingSchema = {
  title?: string
  secret?: boolean
  default?: unknown
  properties?: Record<string, SettingSchema>
  additionalProperties?: boolean | SettingSchema
}

export type PluginOverview = {
  id: string
  name: string
  version: string
  isOn: boolean
  state: 'starting' | 'running' | 'restarting' | 'stopped' | 'failed' | 'elsewhere'
  problem?: string
  manifest?: Manifest
  settings?: SettingSchema
}

export type PluginPreview = {
  manifest: Manifest
  settings?: SettingSchema
  replaces?: string
}

export type CoreEvent = {
  id: number
  name: string
  address?: string
  data: {
    text?: string
    urgent?: boolean
    choices?: { label: string }[]
  }
  at: number
}
