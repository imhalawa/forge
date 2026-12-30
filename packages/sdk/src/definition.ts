import type { Schema } from './json-schema'

export type Definition = {
  name: string
  kind: 'query' | 'command' | 'event'
  about: string
  input?: Schema
  output?: Schema
  timeoutSeconds?: number
  pageOnly?: boolean
}
