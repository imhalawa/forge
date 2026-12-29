import type { Contributes } from '@imhalawa/forge-sdk/contributes'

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
  contributes?: Contributes
  answersForOthers?: Record<string, string[]>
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
  isBuiltIn: boolean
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
