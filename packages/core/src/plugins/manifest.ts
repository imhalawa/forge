import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { Contributes } from '@imhalawa/forge-sdk/contributes'
import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'
import { Problem } from '@imhalawa/forge-sdk/problem'
import { check } from '../schema-checks'
import { FORGE_VERSION } from '@imhalawa/forge-sdk/version'
import { needsNewerForge, problemsOfPlugin } from './manifest-checks'
import { pageFileProblems } from './page-file-checks'
import { CATALOG_SCHEMA, MANIFEST_SCHEMA, SETTINGS_SCHEMA } from './manifest-schema'

export type Manifest = {
  id: string
  name: string
  version: string
  description: string
  author: { name: string; url?: string }
  icon: string
  minForgeVersion: string
  uses: { programs: string[]; websites: string[] }
  runsIn?: string
  offers: string[]
  answersForOthers?: Record<string, string[]>
  asks?: string[]
  sends?: string[]
  listensTo?: string[]
  agentTools?: string[]
  contributes?: Contributes
}

export type PluginPackage = {
  folder: string
  manifest: Manifest
  settings?: Schema
  definitions: Definition[]
}

const MANIFEST = 'manifest.json'
const SETTINGS = 'settings.schema.json'
const CATALOG = 'catalog.json'

const readJson = (folder: string, name: string): unknown => {
  const path = join(folder, name)
  if (!existsSync(path)) throw new Problem('invalid-plugin', `There is no ${name} in ${folder}.`)

  const text = readFileSync(path, 'utf8')
  try {
    return JSON.parse(text)
  } catch {
    throw new Problem('invalid-plugin', `${name} is not valid JSON.`)
  }
}

const checked = (name: string, given: unknown, schema: Schema): unknown => {
  const { value, problems } = check(given, schema)
  if (problems.length > 0) throw new Problem('invalid-plugin', `${name}: ${problems.join(', ')}`)
  return value
}

const readManifest = (folder: string): Manifest => {
  const given = readJson(folder, MANIFEST)
  const newer = needsNewerForge(given)
  const tooOld = `This plugin needs Forge ${newer} or newer. You have ${FORGE_VERSION}.`
  if (newer) throw new Problem('invalid-plugin', tooOld)
  return checked(MANIFEST, given, MANIFEST_SCHEMA) as Manifest
}

const readSettings = (folder: string): Schema | undefined => {
  if (!existsSync(join(folder, SETTINGS))) return undefined
  return checked(SETTINGS, readJson(folder, SETTINGS), SETTINGS_SCHEMA) as Schema
}

export const readPlugin = (folder: string): PluginPackage => {
  const manifest = readManifest(folder)
  const givenDefinitions = readJson(folder, CATALOG)
  const definitions = checked(CATALOG, givenDefinitions, CATALOG_SCHEMA) as Definition[]
  const plugin = { folder, manifest, settings: readSettings(folder), definitions }

  const problems = [...problemsOfPlugin(plugin), ...pageFileProblems(plugin)]
  if (problems.length > 0) throw new Problem('invalid-plugin', `Plugin ${manifest.id}: ${problems.join('; ')}.`)
  return plugin
}
