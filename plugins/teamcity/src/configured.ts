import { readOldConfig } from '../../../packages/sdk/src'
import type { PipelineEntry, Pipelines, ServerSetting, Settings } from './types'

type OldSettings = { teamcityTokens?: Record<string, string> }

export const pipelinesOf = (settings: Settings): Pipelines => {
  if (Object.keys(settings.pipelines).length > 0) return settings.pipelines
  return (readOldConfig('pipelines.json') ?? {}) as Pipelines
}

export const entriesOf = (mapped: Pipelines[string] | undefined): PipelineEntry[] => {
  if (!mapped || 'none' in mapped) return []
  return Array.isArray(mapped) ? mapped : [mapped]
}

export const oldTokenName = (server: string): string | undefined => {
  const old = readOldConfig('settings.json') as OldSettings | undefined
  return old?.teamcityTokens?.[server]
}

export const serverOf = (settings: Settings, name: string): Required<Pick<ServerSetting, 'url'>> & ServerSetting => {
  const saved = settings.servers[name]
  return { url: saved?.url ?? `https://${name}`, token: saved?.token }
}
