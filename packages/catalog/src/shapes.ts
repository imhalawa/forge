import type { Definition } from '@imhalawa/forge-sdk/definition'
import type { Schema } from '@imhalawa/forge-sdk/json-schema'

export type Shape<Value = unknown> = Schema & { readonly example?: Value }

export type ValueOf<Given> = Given extends { readonly example?: infer Value } ? Value : unknown

type Fields = Record<string, Schema>
type RequiredValues<Given extends Fields> = { [Name in keyof Given]: ValueOf<Given[Name]> }
type OptionalValues<Given extends Fields> = { [Name in keyof Given]?: ValueOf<Given[Name]> }

type Details<Input, Output> = {
  input?: Shape<Input>
  output?: Shape<Output>
  timeoutSeconds?: number
}

export type Known<Name extends string, Input, Output> = Definition & { name: Name } & Details<Input, Output>

export const COMMAND_SECONDS = 60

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

export const query = <Name extends string, Input, Output>(
  name: Name,
  about: string,
  details: Details<Input, Output>,
): Known<Name, Input, Output> => ({ name, kind: 'query', about, ...details })

export const command = <Name extends string, Input, Output>(
  name: Name,
  about: string,
  details: Details<Input, Output>,
): Known<Name, Input, Output> => ({ name, kind: 'command', about, timeoutSeconds: COMMAND_SECONDS, ...details })

export const event = <Name extends string, Output>(
  name: Name,
  about: string,
  output: Shape<Output>,
): Known<Name, unknown, Output> => ({ name, kind: 'event', about, output })
