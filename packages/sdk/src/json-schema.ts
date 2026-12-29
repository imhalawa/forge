export type Schema = {
  $ref?: string
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  pattern?: string
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  properties?: Record<string, Schema>
  required?: string[]
  additionalProperties?: boolean | Schema
  propertyNames?: Schema
  items?: Schema
  maxItems?: number
  anyOf?: Schema[]
  $defs?: Record<string, Schema>
  title?: string
  description?: string
  default?: unknown
  secret?: boolean
  format?: 'multiline'
}

const REF_PREFIX = '#/$defs/'
const SHOWN_LENGTH = 80

const kindOf = (value: unknown): string => {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return Number.isInteger(value) ? 'integer' : typeof value
}

const typeMatches = (value: unknown, type: string): boolean => {
  const kind = kindOf(value)
  return kind === type || (type === 'number' && kind === 'integer')
}

const resolve = (schema: Schema, root: Schema): Schema => {
  if (!schema.$ref?.startsWith(REF_PREFIX)) return schema
  return root.$defs?.[schema.$ref.slice(REF_PREFIX.length)] ?? {}
}

const show = (value: unknown) => JSON.stringify(value)?.slice(0, SHOWN_LENGTH)

const textProblems = (value: string, schema: Schema, at: string): string[] => {
  const { minLength, maxLength, pattern } = schema
  const problems: string[] = []

  if (minLength !== undefined && value.length < minLength) problems.push(`${at}: must not be empty`)
  if (maxLength !== undefined && value.length > maxLength) {
    problems.push(`${at}: must be at most ${maxLength} characters`)
  }
  if (pattern !== undefined && !new RegExp(pattern, 'u').test(value)) {
    problems.push(`${at}: ${show(value)} does not match ${pattern}`)
  }
  return problems
}

const listProblems = (value: unknown[], schema: Schema, root: Schema, at: string): string[] => {
  const { maxItems, items } = schema
  const tooMany = maxItems !== undefined && value.length > maxItems
  const problems = tooMany ? [`${at}: must have at most ${maxItems} items`] : []
  if (!items) return problems

  const inItems = value.flatMap((item, index) => problemsOf(item, items, root, `${at}[${index}]`))
  return [...problems, ...inItems]
}

const fieldProblems = (field: string, value: unknown, schema: Schema, root: Schema, at: string): string[] => {
  const known = schema.properties?.[field]
  if (known) return problemsOf(value, known, root, at)

  if (schema.propertyNames && problemsOf(field, schema.propertyNames, root, at).length > 0) {
    return [`${at}: ${show(field)} is not an allowed field name`]
  }
  const { additionalProperties } = schema
  if (additionalProperties === false) return [`${at}: is not a field forge knows`]
  if (typeof additionalProperties === 'object') return problemsOf(value, additionalProperties, root, at)
  return []
}

const objectProblems = (value: object, schema: Schema, root: Schema, at: string): string[] => {
  const record = value as Record<string, unknown>
  const missing = (schema.required ?? []).filter(field => record[field] === undefined)
  const inFields = Object.entries(record)
    .filter(([, child]) => child !== undefined)
    .flatMap(([field, child]) => fieldProblems(field, child, schema, root, `${at}.${field}`))

  return [...missing.map(field => `${at}.${field}: is required`), ...inFields]
}

export const problemsOf = (value: unknown, given: Schema, root: Schema = given, at = '$'): string[] => {
  const schema = resolve(given, root)
  if (schema.anyOf) {
    const fits = schema.anyOf.some(choice => problemsOf(value, choice, root, at).length === 0)
    return fits ? [] : [`${at}: ${show(value)} does not match any allowed type`]
  }

  const types = [schema.type ?? []].flat()
  if (types.length && !types.some(type => typeMatches(value, type))) {
    return [`${at}: must be ${types.join(' or ')}, not ${kindOf(value)}`]
  }
  if (schema.enum && !schema.enum.includes(value)) {
    return [`${at}: ${show(value)} is not one of ${schema.enum.map(show).join(', ')}`]
  }
  if ('const' in schema && schema.const !== value) return [`${at}: must be ${show(schema.const)}`]

  if (typeof value === 'string') return textProblems(value, schema, at)
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum) {
    return [`${at}: must be at least ${schema.minimum}`]
  }
  if (typeof value === 'number' && schema.maximum !== undefined && value > schema.maximum) {
    return [`${at}: must be at most ${schema.maximum}`]
  }
  if (Array.isArray(value)) return listProblems(value, schema, root, at)
  if (kindOf(value) === 'object') return objectProblems(value as object, schema, root, at)
  return []
}
