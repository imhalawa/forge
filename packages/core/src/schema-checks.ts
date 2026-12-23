import { problemsOf, type Schema as BaseSchema } from './json-schema'

export type Schema = Omit<BaseSchema, 'properties' | 'items' | 'additionalProperties' | '$defs' | 'anyOf'> & {
  properties?: Record<string, Schema>
  items?: Schema
  additionalProperties?: boolean | Schema
  anyOf?: Schema[]
  $defs?: Record<string, Schema>
  default?: unknown
  secret?: boolean
}

type Fields = Record<string, unknown>
type Checked = { value: unknown; problems: string[] }

const KNOWN_WORDS = new Set([
  '$ref', '$id', '$schema', '$defs', 'type', 'enum', 'const', 'pattern', 'minLength', 'maxLength', 'minimum',
  'properties', 'required', 'additionalProperties', 'propertyNames', 'items', 'maxItems', 'anyOf',
  'title', 'description', 'default', 'secret',
])
const REFERENCE_PREFIX = '#/$defs/'

export const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const childSchemas = (schema: Fields): unknown[] => {
  const { properties, $defs, items, propertyNames, additionalProperties, anyOf } = schema
  const named = [properties, $defs].filter(isFields).flatMap(group => Object.values(group))
  const single = [items, propertyNames, additionalProperties].filter(isFields)
  const choices = Array.isArray(anyOf) ? anyOf : []
  return [...named, ...single, ...choices]
}

export const unknownSchemaWords = (schema: unknown): string[] => {
  if (!isFields(schema)) return ['a schema must be an object']

  const unknownWords = Object.keys(schema).filter(word => !KNOWN_WORDS.has(word))
  const unknownInside = childSchemas(schema).flatMap(unknownSchemaWords)
  return [...unknownWords, ...unknownInside]
}

const followReference = (schema: Schema, root: Schema): Schema => {
  if (!schema.$ref) return schema
  const name = schema.$ref.slice(REFERENCE_PREFIX.length)
  return root.$defs?.[name] ?? {}
}

const withoutUnknownFields = (value: unknown, given: Schema, root: Schema): unknown => {
  const schema = followReference(given, root)
  const { items, properties, additionalProperties } = schema

  if (Array.isArray(value)) {
    return items ? value.map(item => withoutUnknownFields(item, items, root)) : value
  }
  if (!isFields(value) || !properties) return value

  const kept: Fields = {}
  for (const [name, child] of Object.entries(value)) {
    const known = properties[name]
    if (known) kept[name] = withoutUnknownFields(child, known, root)
    else if (additionalProperties !== undefined) kept[name] = child
  }
  return kept
}

export const check = (value: unknown, schema: Schema = {}): Checked => {
  const text = JSON.stringify(value ?? {})
  const plain: unknown = JSON.parse(text)
  const kept = withoutUnknownFields(plain, schema, schema)
  return { value: kept, problems: problemsOf(kept, schema as BaseSchema) }
}
