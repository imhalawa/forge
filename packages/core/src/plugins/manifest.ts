import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { Problem } from '../../../sdk/src/problem'
import type { Contract } from '../contract-book'
import { check, type Schema } from '../schema-checks'
import { FORGE_VERSION } from '../version'
import { needsNewerForge, problemsOfPlugin } from './manifest-checks'
import { CONTRACTS_SCHEMA, MANIFEST_SCHEMA } from './manifest-schema'

export type Manifest = {
  id: string
  name: string
  version: string
  protocol: number
  description: string
  author: { name: string; url?: string }
  icon: string
  minForgeVersion: string
  uses: { programs: string[]; websites: string[] }
  run?: string[]
  runsIn?: string
  offers: string[]
  views?: { id: string; title: string; icon: string }[]
  bridges?: Record<string, string[]>
  asks?: string[]
  sends?: string[]
  settings?: Schema
  skills?: string
  agentTools?: string[]
}

export type PluginPackage = {
  folder: string
  manifest: Manifest
  contracts: Contract[]
}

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
  const given = readJson(folder, 'forge.json')
  const newer = needsNewerForge(given)
  if (newer) throw new Problem('invalid-plugin', `This plugin needs forge ${newer}, this is ${FORGE_VERSION}.`)
  return checked('forge.json', given, MANIFEST_SCHEMA) as Manifest
}

export const readPlugin = (folder: string): PluginPackage => {
  const manifest = readManifest(folder)
  const givenContracts = readJson(folder, 'contracts.json')
  const contracts = checked('contracts.json', givenContracts, CONTRACTS_SCHEMA) as Contract[]
  const plugin = { folder, manifest, contracts }

  const problems = problemsOfPlugin(plugin)
  if (problems.length > 0) throw new Problem('invalid-plugin', `${manifest.id} ${problems.join(', and ')}.`)
  return plugin
}
