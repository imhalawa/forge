import type { Contract } from '@imhalawa/forge-sdk/contract'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'

type Fields = Record<string, Schema>
type Details = Pick<Contract, 'input' | 'output' | 'timeoutSeconds'>

export const text: Schema = { type: 'string' }
export const number: Schema = { type: 'number' }
export const flag: Schema = { type: 'boolean' }
export const anything: Schema = {}
export const nothing: Schema = { type: 'object' }

export const oneOf = (...words: string[]): Schema => ({ enum: words })
export const list = (items: Schema): Schema => ({ type: 'array', items })
export const mapOf = (values: Schema): Schema => ({ type: 'object', additionalProperties: values })

export const fields = (required: Fields, optional: Fields = {}): Schema => ({
  type: 'object',
  required: Object.keys(required),
  properties: { ...required, ...optional },
})

export const read = (id: string, about: string, details: Details): Contract => ({
  id, kind: 'read', about, ...details,
})

export const action = (id: string, about: string, details: Details): Contract => ({
  id, kind: 'action', about, timeoutSeconds: 60, ...details,
})

export const event = (id: string, about: string, output: Schema): Contract => ({
  id, kind: 'event', about, output,
})
