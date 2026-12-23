import type { Pipelines } from './domain/pipeline'

export type States = Record<string, Record<string, string>>

export type ServerSetting = {
  url?: string
  token?: string
}

export type Settings = {
  servers: Record<string, ServerSetting>
  pipelines: Pipelines
  states: States
}
