import type { Schema } from '@imhalawa/forge-sdk/json-schema'

export const TEXT: Schema = { type: 'string', minLength: 1 }
export const TEXTS: Schema = { type: 'array', items: TEXT }
export const NAME: Schema = { type: 'string', pattern: '^[a-z][a-z0-9-]*$' }

export const onlyFields = (required: Record<string, Schema>, optional: Record<string, Schema> = {}): Schema => ({
  type: 'object',
  required: Object.keys(required),
  properties: { ...required, ...optional },
  additionalProperties: false,
})

export const listOf = (items: Schema): Schema => ({ type: 'array', items })
