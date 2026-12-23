import type { Schema } from './json-schema'

export type Contract = {
  id: string
  kind: 'read' | 'action' | 'event'
  about: string
  input?: Schema
  output?: Schema
  timeoutSeconds?: number
}
