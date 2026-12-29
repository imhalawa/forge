export type FieldSchema = {
  type?: string
  title?: string
  description?: string
  enum?: unknown[]
  secret?: boolean
  default?: unknown
  format?: string
}

export type FieldKind = 'secret' | 'choice' | 'flag' | 'number' | 'text' | 'long' | 'json'

export type Draft = Record<string, string | boolean>

export type Fields = Record<string, FieldSchema>

const JSON_INDENT = 2
const NUMBER_TYPES = ['number', 'integer']

export const kindOf = (schema: FieldSchema): FieldKind => {
  if (schema.secret) return 'secret'
  if (schema.enum) return 'choice'
  if (schema.type === 'boolean') return 'flag'
  if (NUMBER_TYPES.includes(schema.type ?? '')) return 'number'
  if (schema.type === 'string') return schema.format === 'multiline' ? 'long' : 'text'
  return 'json'
}

const shown = (schema: FieldSchema, value: unknown): string | boolean => {
  const kind = kindOf(schema)
  if (kind === 'flag') return value === true
  if (value === undefined) return ''
  if (kind === 'secret') return (value as { env?: string }).env ?? ''
  if (kind === 'json') return JSON.stringify(value, undefined, JSON_INDENT)
  return String(value)
}

export const toDraft = (fields: Fields, values: Record<string, unknown>): Draft =>
  Object.fromEntries(Object.entries(fields).map(([name, schema]) => [name, shown(schema, values[name])]))

const read = (schema: FieldSchema, given: string | boolean): unknown => {
  const kind = kindOf(schema)
  if (kind === 'flag') return given === true

  const text = String(given)
  if (!text.trim()) return undefined
  if (kind === 'secret') return { env: text.trim() }
  if (kind === 'choice') return schema.enum?.find(choice => String(choice) === text)
  if (kind === 'number') return Number(text)
  if (kind === 'json') return JSON.parse(text)
  return text
}

export const toValues = (fields: Fields, draft: Draft, values: Record<string, unknown>) => {
  const saved: Record<string, unknown> = { ...values }
  const problems: string[] = []

  for (const [name, schema] of Object.entries(fields)) {
    let value: unknown
    try {
      value = read(schema, draft[name] ?? '')
    } catch {
      problems.push(`${schema.title ?? name} is not valid JSON.`)
      continue
    }
    const isDefault = JSON.stringify(value) === JSON.stringify(schema.default)
    if (value === undefined || isDefault) delete saved[name]
    else saved[name] = value
  }
  return { values: saved, problems }
}
