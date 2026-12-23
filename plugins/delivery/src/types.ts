export type Settings = {
  source: 'old-store' | 'own'
  ticketAddress: string
  changeAddress: string
  folderAddress: string
  environments: string[]
  doneStatuses: string[]
}

export type Note = { kind: string; text: string; at?: string }

export type Lane = {
  id: string
  pr: string
  subTask: string
  state: string
  branch?: string
  worktree?: string | null
  prUrl?: string | null
  dependsOn?: string[]
  prClosed?: boolean
  stoppedFrom?: string | null
  finding?: { summary: string; options?: string[] } | null
  notes?: Note[]
  rules?: { done: number[]; now: number | null }
}

export type PlanRow = {
  pr: string
  subTask: string
  name?: string
  title?: string
  hold?: string
  mergeAfter?: { pr: string; deployedTo: string }
  rules?: string[]
  criteria?: string[]
  dependsOn?: string[]
}

export type Criterion = {
  criterion: string
  by: string
  subTask?: string
  source?: string
}

export type Task = { key: string; title?: string; status?: string }

export type RunRecord = {
  parent?: string | null
  maxLanes?: number
  lanes: Lane[]
  plan?: {
    parent?: { key: string; title?: string }
    environments?: string[]
    doneStatus?: string
    done?: Criterion[]
    tasks?: Task[]
    prs: PlanRow[]
  }
  deploy?: Record<string, Record<string, string>>
  verify?: Record<string, string>
  cleanup?: Record<string, unknown>
  gaps?: Record<string, { gap: string; state: string }>
}

export type Part = {
  pr: string
  subTask: string
  lane?: Lane
  row?: PlanRow
}

export type Run = { key: string; record: RunRecord }

export type ChangeFacts = {
  state: string
  mergeable?: boolean
  missing?: string[]
  checks?: { state: string }[]
}
