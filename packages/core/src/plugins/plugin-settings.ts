import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import type { Schema } from '@imhalawa/forge-sdk/json-schema'

import { checkedAgainst } from '../contract-book'
import { isFields } from '../schema-checks'
import type { Secrets } from './secrets'

type Values = Record<string, unknown>

const OWNER_ONLY = 0o600

const defaultsOf = (schema: Schema): Values => {
  const fields = Object.entries(schema.properties ?? {})
  const withDefault = fields.filter(([, field]) => field.default !== undefined)
  return Object.fromEntries(withDefault.map(([name, field]) => [name, field.default]))
}

export class PluginSettings {
  constructor(
    private readonly folder: string,
    private readonly secrets: Secrets,
  ) {}

  view(plugin: string, schema: Schema = {}): Values {
    return { ...defaultsOf(schema), ...this.saved(plugin) }
  }

  resolved(plugin: string, schema: Schema = {}): Values {
    const values = this.view(plugin, schema)
    return this.withSecrets(values, schema) as Values
  }

  save(plugin: string, schema: Schema = {}, values: unknown): void {
    const checked = checkedAgainst(schema, values, 'invalid-input', 'settings')
    const path = this.pathOf(plugin)
    const draft = `${path}.new`

    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(draft, `${JSON.stringify(checked, undefined, 2)}\n`)
    chmodSync(draft, OWNER_ONLY)
    renameSync(draft, path)
  }

  private withSecrets(value: unknown, schema: Schema): unknown {
    if (schema.secret) return this.secrets.find(value)

    const { items, properties, additionalProperties } = schema
    if (Array.isArray(value) && items) return value.map(item => this.withSecrets(item, items))
    if (!isFields(value)) return value

    const others = isFields(additionalProperties) ? (additionalProperties as Schema) : {}
    const fields = Object.entries(value)
    return Object.fromEntries(
      fields.map(([name, child]) => [name, this.withSecrets(child, properties?.[name] ?? others)]),
    )
  }

  private saved(plugin: string): Values {
    const path = this.pathOf(plugin)
    if (!existsSync(path)) return {}
    const text = readFileSync(path, 'utf8')
    return JSON.parse(text) as Values
  }

  private pathOf(plugin: string): string {
    return join(this.folder, 'config', 'plugins', `${plugin}.json`)
  }
}
