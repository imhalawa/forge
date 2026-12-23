import type { Core } from './core-calls'
import type { CoreEvent } from './core-types'

export type PluginContext<Settings> = {
  core: Core
  settings: Settings
  dataFolder: string
}

export type Asked<Settings = object, Input = Record<string, unknown>> = PluginContext<Settings> & {
  address: string
  input: Input
  commandId?: string
}

export type Answer<Settings> = (asked: Asked<Settings, any>) => unknown
export type Listener<Settings> = (event: CoreEvent, context: PluginContext<Settings>) => unknown
export type Job<Settings> = (context: PluginContext<Settings>) => unknown
