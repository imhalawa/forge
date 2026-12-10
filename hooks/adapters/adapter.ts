// The seam between forge and an outside system. An adapter reads one thing about one PR and never throws.

export type Why = 'unmapped' | 'notoken' | 'unauthorised' | 'unreachable' | 'unknown'
export type Result<F> = { ok: true; facet: F } | { ok: false; why: Why; detail?: string; link?: string }

import type { Fact } from '../../types'
export type { Fact }

// A PR, as the poller hands it to an adapter: its link, where its repo is cloned, and what each adapter found before.
export type PrRef = { url: string; run: string; repo?: string; facts: Record<string, Fact | undefined> }

// The calls an adapter may make on the host. Tests pass a fake.
export type Host = {
  run: (argv: readonly string[], opts?: { env?: Record<string, string> }) => Promise<{ exitCode: number; stdout: string }>
  fetch: (url: string, init?: { headers?: Record<string, string> }) => Promise<{ status: number; ok: boolean; text: string }>
  // The read-only token for a TeamCity server; the host spells each variable it reads, so a name is never passed in.
  token: (server: string) => Promise<string | undefined>
}

// `fetched` and `cache` live for one poll cycle: a repo is fetched once, a URL read once.
export type Ctx = { host: Host; now: number; pipelines: Pipelines; fetched: Set<string>; cache: Map<string, Promise<unknown>> }

export type Adapter = {
  id: string
  // Does this adapter have anything to say about the PR yet?
  applies: (pr: PrRef) => boolean
  read: (pr: PrRef, ctx: Ctx) => Promise<Result<unknown>>
  // Milliseconds until the PR is worth reading again, given the last fact and the time (ms); Infinity for never.
  next: (fact: Fact | undefined, pr: PrRef, now: number) => number
}

// ~/.forge/config/pipelines.json: where each repo deploys from.
export type PipelineEntry = { server: string; project: string; track?: string; note?: string; environments?: Record<string, string> }
// A repo with no CI/CD: `{ "none": true }` says there is no deploy to follow, so forge neither asks nor reads TeamCity.
export type NoPipeline = { none: true; note?: string }
export type Pipelines = Record<string, PipelineEntry[] | PipelineEntry | NoPipeline>
