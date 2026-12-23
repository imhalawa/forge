export type States = Record<string, Record<string, string>>

export type ServerSetting = {
  url?: string
  token?: string
}

export type PipelineEntry = {
  server: string
  project: string
  track?: string
  environments?: Record<string, string>
}

export type NoPipeline = { none: true }

export type Pipelines = Record<string, PipelineEntry[] | PipelineEntry | NoPipeline>

export type Settings = {
  servers: Record<string, ServerSetting>
  pipelines: Pipelines
  states: States
}

export type StepState = 'waiting' | 'queued' | 'pending' | 'running' | 'done' | 'failed'

export type Step = {
  environment: string
  state: StepState
  number?: string
  at?: string
  url?: string
  note?: string
}

export type DeployFacts = {
  track: string
  steps: Step[]
  commit: string
  repository: string
}

export type ChangeFacts = {
  state: string
  repository: string
  mergeCommit?: string
  mergedAt?: string
}

export type Deploy = {
  change?: string
  mergedAt?: string
  facts?: DeployFacts
  kinds?: Record<string, string>
  problem?: string
  readAt: number
}
