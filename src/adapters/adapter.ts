export type Why = 'unmapped' | 'notoken' | 'unauthorised' | 'unreachable' | 'unknown'
export type Result<F> = { ok: true; facet: F } | { ok: false; why: Why; detail?: string; link?: string }

import type { Fact } from '../../types'
import type { StateReader } from '../state/vendor-states'
export type { Fact }

export type PrRef = { url: string; run: string; repo?: string; facts: Record<string, Fact | undefined> }

export type Host = {
  run: (argv: readonly string[], opts?: { env?: Record<string, string> }) => Promise<{ exitCode: number; stdout: string }>
  fetch: (url: string, init?: { headers?: Record<string, string> }) => Promise<{ status: number; ok: boolean; text: string }>
  token: (server: string) => Promise<string | undefined>
}

export type Ctx = { host: Host; now: number; pipelines: Pipelines; read: StateReader; fetched: Set<string>; cache: Map<string, Promise<unknown>>; lasting?: Map<string, { at: number; value: Promise<unknown> }> }

export type Adapter = {
  id: string
  applies: (pr: PrRef) => boolean
  read: (pr: PrRef, ctx: Ctx) => Promise<Result<unknown>>
  next: (fact: Fact | undefined, pr: PrRef, now: number) => number
}

export type PipelineEntry = { server: string; project: string; track?: string; note?: string; environments?: Record<string, string> }
export type NoPipeline = { none: true; note?: string }
export type Pipelines = Record<string, PipelineEntry[] | PipelineEntry | NoPipeline>
