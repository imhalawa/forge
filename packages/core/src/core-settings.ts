import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { checkedAgainst } from './catalog'
import { readSettingsFile } from './settings-file'

export type CoreSettings = {
  secretSources: string[]
  providers: Record<string, string>
  web: { port: number }
}

const DEFAULT_PORT = 4823
const NOTHING_SET: CoreSettings = { secretSources: [], providers: {}, web: { port: DEFAULT_PORT } }

export const CORE_SETTINGS_SCHEMA: Schema = {
  type: 'object',
  properties: {
    port: {
      title: 'Port',
      description: 'If this port is in use, Forge picks a free one. Restart Forge to apply a change.',
      type: 'integer',
      minimum: 1,
      maximum: 65_535,
      default: DEFAULT_PORT,
    },
  },
}

const pathIn = (folder: string): string => join(folder, 'config', 'core.json')

export const readCoreSettings = (folder: string): CoreSettings => {
  const saved = readSettingsFile(pathIn(folder)) as Partial<CoreSettings>
  return { ...NOTHING_SET, ...saved, web: { ...NOTHING_SET.web, ...saved.web } }
}

export const saveCoreSettings = (folder: string, values: unknown): void => {
  const web = checkedAgainst(CORE_SETTINGS_SCHEMA, values, 'invalid-input', 'settings')
  const path = pathIn(folder)
  const draft = `${path}.new`
  const saved = { ...readSettingsFile(path), web }

  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(draft, `${JSON.stringify(saved, undefined, 2)}\n`)
  renameSync(draft, path)
}
