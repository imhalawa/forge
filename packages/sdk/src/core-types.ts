import type { ProblemShape } from './problem'

export type NewLink = {
  from: string
  name: string
  to: string
}

export type Link = NewLink & {
  by: string
  at: number
}

export type NewEvent = {
  name: string
  address?: string
  data?: Record<string, unknown>
}

export type CoreEvent = {
  id: number
  name: string
  address?: string
  data: Record<string, unknown>
  by: string
  at: number
}

export type StoredDocument<Value = unknown> = {
  key: string
  version: number
  value: Value
}

export type Write = {
  collection: string
  key: string
  value?: unknown
  isDelete?: boolean
  expects?: number
}

export type Commit = {
  writes?: Write[]
  links?: NewLink[]
  unlinks?: NewLink[]
  events?: NewEvent[]
}

export type CommitResult = {
  versions: number[]
  eventIds: number[]
}

export type LinkQuery = {
  from?: string
  to?: string
  names?: string[]
  depth?: number
}

export type Answered<Value = unknown> = {
  address?: string
  by?: string
  value?: Value
  problem?: ProblemShape
}

export type Request = {
  name: string
  address?: string
  addresses?: string[]
  input?: unknown
  commandId?: string
  everyone?: boolean
  provider?: string
}
