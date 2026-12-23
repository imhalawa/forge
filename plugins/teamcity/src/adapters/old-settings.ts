import { readOldConfig } from '@imhalawa/forge-sdk'

import type { Pipelines } from '../domain/pipeline'
import type { Settings } from '../settings'

type OldSettings = { teamcityTokens?: Record<string, string> }

export const pipelinesOf = (settings: Settings): Pipelines => {
  if (Object.keys(settings.pipelines).length > 0) return settings.pipelines
  return (readOldConfig('pipelines.json') ?? {}) as Pipelines
}

export const oldTokenName = (server: string): string | undefined => {
  const old = readOldConfig('settings.json') as OldSettings | undefined
  return old?.teamcityTokens?.[server]
}
