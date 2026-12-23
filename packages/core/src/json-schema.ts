export type Schema = {
  $ref?: string
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  pattern?: string
  minLength?: number
  maxLength?: number
  minimum?: number
  properties?: Record<string, Schema>
  required?: string[]
  additionalProperties?: boolean | Schema
  propertyNames?: Schema
  items?: Schema
  maxItems?: number
  description?: string
  title?: string
  $id?: string
  $schema?: string
  [annotation: `x-${string}`]: unknown
  anyOf?: Schema[]
  $defs?: Record<string, Schema>
}

const REF_PREFIX = '#/$defs/'

const kindOf = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'array' : Number.isInteger(value) ? 'integer' : typeof value

const typeMatches = (value: unknown, type: string): boolean => {
  const kind = kindOf(value)
  return kind === type || (type === 'number' && kind === 'integer')
}

const resolve = (schema: Schema, root: Schema): Schema =>
  schema.$ref?.startsWith(REF_PREFIX) ? root.$defs?.[schema.$ref.slice(REF_PREFIX.length)] ?? {} : schema

const show = (value: unknown) => JSON.stringify(value)?.slice(0, 80)

export const problemsOf = (value: unknown, given: Schema, root: Schema = given, at = '$'): string[] => {
  const schema = resolve(given, root)
  if (schema.anyOf) return schema.anyOf.some(choice => problemsOf(value, choice, root, at).length === 0) ? [] : [`${at}: ${show(value)} matches none of the allowed shapes`]
  const types = schema.type === undefined ? [] : Array.isArray(schema.type) ? schema.type : [schema.type]
  if (types.length && !types.some(type => typeMatches(value, type))) return [`${at}: must be ${types.join(' or ')}, not ${kindOf(value)}`]
  if (schema.enum && !schema.enum.includes(value)) return [`${at}: ${show(value)} is not one of ${schema.enum.map(show).join(', ')}`]
  if ('const' in schema && schema.const !== value) return [`${at}: must be ${show(schema.const)}`]
  const problems: string[] = []
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) problems.push(`${at}: must not be empty`)
    if (schema.maxLength !== undefined && value.length > schema.maxLength) problems.push(`${at}: must be at most ${schema.maxLength} characters`)
    if (schema.pattern !== undefined && !new RegExp(schema.pattern, 'u').test(value)) problems.push(`${at}: ${show(value)} does not match ${schema.pattern}`)
  }
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum) problems.push(`${at}: must be at least ${schema.minimum}`)
  if (Array.isArray(value) && schema.maxItems !== undefined && value.length > schema.maxItems) problems.push(`${at}: must have at most ${schema.maxItems} items`)
  if (Array.isArray(value) && schema.items) value.forEach((item, index) => problems.push(...problemsOf(item, schema.items!, root, `${at}[${index}]`)))
  if (kindOf(value) === 'object') {
    const record = value as Record<string, unknown>
    for (const field of schema.required ?? []) if (record[field] === undefined) problems.push(`${at}.${field}: is required`)
    for (const [field, child] of Object.entries(record)) {
      if (child === undefined) continue
      const where = `${at}.${field}`
      const known = schema.properties?.[field]
      if (known) { problems.push(...problemsOf(child, known, root, where)); continue }
      if (schema.propertyNames) {
        const named = problemsOf(field, schema.propertyNames, root, where)
        if (named.length) { problems.push(`${where}: ${show(field)} is not an allowed key`); continue }
      }
      if (schema.additionalProperties === false) problems.push(`${where}: is not a field forge knows`)
      else if (typeof schema.additionalProperties === 'object') problems.push(...problemsOf(child, schema.additionalProperties, root, where))
    }
  }
  return problems
}
