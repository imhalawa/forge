import type { NewWorkEntry } from '@imhalawa/forge-sdk/contributes'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'

import type { Added } from './contributions'
import type { PluginOverview } from './plugin'
import type { Fields } from './settings-fields'

export type NewWork = Added<NewWorkEntry> & { icon?: string }

export const newWorkOf = (entries: Added<NewWorkEntry>[], plugins: PluginOverview[]): NewWork[] =>
  entries.map(entry => ({ ...entry, icon: plugins.find(plugin => plugin.id === entry.plugin)?.manifest?.icon }))

export const formFields = (input: Schema | undefined): { fields: Fields; required: string[] } => {
  const titled = Object.entries(input?.properties ?? {}).filter(([, property]) => property.title)
  const required = (input?.required ?? []).filter(name => titled.some(([titledName]) => titledName === name))
  return { fields: Object.fromEntries(titled) as Fields, required }
}

export const missingIn = (input: Schema | undefined, given: Record<string, string | boolean>): string[] => {
  const { fields, required } = formFields(input)
  return required.filter(name => !String(given[name] ?? '').trim()).map(name => fields[name]!.title!)
}
