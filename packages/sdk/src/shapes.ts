import type { Schema } from './json-schema'

export type Shape<Value = unknown> = Schema & { readonly example?: Value }

export type ValueOf<Given> = Given extends { readonly example?: infer Value } ? Value : unknown

type Fields = Record<string, Schema>
type RequiredValues<Given extends Fields> = { [Name in keyof Given]: ValueOf<Given[Name]> }
type OptionalValues<Given extends Fields> = { [Name in keyof Given]?: ValueOf<Given[Name]> }

export const text: Shape<string> = { type: 'string' }
export const number: Shape<number> = { type: 'number' }
export const flag: Shape<boolean> = { type: 'boolean' }
export const anything: Shape = {}
export const nothing: Shape<object> = { type: 'object' }

export const oneOf = <Word extends string>(...words: Word[]): Shape<Word> => ({ enum: words })

export const list = <Item extends Schema>(items: Item): Shape<ValueOf<Item>[]> => ({ type: 'array', items })

export const mapOf = <Item extends Schema>(values: Item): Shape<Record<string, ValueOf<Item>>> => ({
  type: 'object',
  additionalProperties: values,
})

export const fields = <Required extends Fields, Optional extends Fields = Record<never, Schema>>(
  required: Required,
  optional?: Optional,
): Shape<RequiredValues<Required> & OptionalValues<Optional>> => ({
  type: 'object',
  required: Object.keys(required),
  properties: { ...required, ...optional },
})
