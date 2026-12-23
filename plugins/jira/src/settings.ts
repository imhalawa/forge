import type { PluginContext } from '@imhalawa/forge-sdk'

import type { Stage } from './domain/stage'

type Source = 'old-store' | 'agent' | 'token'

export type Settings = {
  source: Source
  site: string
  email: string
  token?: string
  server: string
  cloudId: string
  defaultType: string
  stages: Record<string, Stage>
  doneStatuses: string[]
  categories: Record<string, Stage>
}

export type Context = PluginContext<Settings>
