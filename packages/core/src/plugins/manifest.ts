import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { Problem } from '../../../sdk/src/problem'
import type { Contract } from '../contract-book'
import { check, unknownSchemaWords, type Schema } from '../schema-checks'

export type Manifest = {
  id: string
  name: string
  version: string
  protocol: number
  run: string[]
  offers: string[]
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

const SUPPORTED_PROTOCOL = 1
const TEXT: Schema = { type: 'string', minLength: 1 }
const TEXTS: Schema = { type: 'array', items: TEXT }
const MANIFEST_SCHEMA: Schema = {
  type: 'object',
  required: ['id', 'name', 'version', 'protocol', 'run', 'offers'],
  properties: {
    id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
    name: TEXT,
    version: TEXT,
    protocol: { type: 'integer' },
    run: TEXTS,
    offers: TEXTS,
    bridges: { type: 'object', additionalProperties: TEXTS },
    asks: TEXTS,
    sends: TEXTS,
    settings: { type: 'object' },
    skills: TEXT,
    agentTools: TEXTS,
  },
}
const CONTRACTS_SCHEMA: Schema = {
  type: 'array',
  items: {
    type: 'object',
    required: ['id', 'kind', 'about'],
    properties: {
      id: { type: 'string', pattern: '^[a-z][a-z0-9-]*(\\.[a-z][a-z0-9-]*)?@[1-9][0-9]*$' },
      kind: { enum: ['read', 'action', 'event'] },
      about: TEXT,
      input: { type: 'object' },
      output: { type: 'object' },
      timeoutSeconds: { type: 'integer', minimum: 1 },
    },
  },
}

const readChecked = (folder: string, name: string, schema: Schema): unknown => {
  const path = join(folder, name)
  if (!existsSync(path)) throw new Problem('invalid-plugin', `There is no ${name} in ${folder}.`)

  const text = readFileSync(path, 'utf8')
  const { value, problems } = check(JSON.parse(text), schema)
  if (problems.length > 0) throw new Problem('invalid-plugin', `${name}: ${problems.join(', ')}`)
  return value
}

const checkSchemas = ({ manifest, contracts }: PluginPackage): void => {
  const ofContracts = contracts.flatMap(contract => [contract.input, contract.output])
  const schemas = [manifest.settings, ...ofContracts].filter(schema => schema !== undefined)
  const words = schemas.flatMap(unknownSchemaWords)
  if (words.length > 0) {
    throw new Problem('invalid-plugin', `${manifest.id} uses schema words forge does not check: ${words.join(', ')}`)
  }
}

const checkShipsContracts = ({ manifest, contracts }: PluginPackage): void => {
  const shipped = new Set(contracts.map(contract => contract.id))
  const missing = [...manifest.offers, ...(manifest.sends ?? [])].filter(id => !shipped.has(id))
  if (missing.length > 0) {
    throw new Problem('invalid-plugin', `${manifest.id} does not ship the contracts ${missing.join(', ')}`)
  }
}

export const readPlugin = (folder: string): PluginPackage => {
  const manifest = readChecked(folder, 'forge.json', MANIFEST_SCHEMA) as Manifest
  const contracts = readChecked(folder, 'contracts.json', CONTRACTS_SCHEMA) as Contract[]
  const plugin = { folder, manifest, contracts }

  if (manifest.protocol !== SUPPORTED_PROTOCOL) {
    const { id, protocol } = manifest
    throw new Problem('invalid-plugin', `${id} needs protocol ${protocol}, forge has ${SUPPORTED_PROTOCOL}.`)
  }
  checkSchemas(plugin)
  checkShipsContracts(plugin)
  return plugin
}
