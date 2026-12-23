import type { PluginContext } from '@imhalawa/forge-sdk'

import type { Stage } from './domain/stage'

export type Settings = {
  site: string
  email: string
  token?: string
  defaultType: string
  stages: Record<string, Stage>
  doneStatuses: string[]
  categories: Record<string, Stage>
}

export type Context = PluginContext<Settings>
