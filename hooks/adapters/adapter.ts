// The seam between forge and an outside system. An adapter reads one thing about one PR and never throws.

export type Why = 'unmapped' | 'unauthorised' | 'unreachable' | 'unknown'
export type Result<F> = { ok: true; facet: F } | { ok: false; why: Why; detail?: string }

// What the store holds for one (PR, adapter): the last good facet, when it was read, and why the last read failed.
export type Fact = { facet: unknown; readAt: number; ok: boolean; why: string | null }

// A PR, as the poller hands it to an adapter: its link, where its repo is cloned, and what each adapter found before.
export type PrRef = { url: string; run: string; repo?: string; facts: Record<string, Fact | undefined> }

// The calls an adapter may make on the host. Tests pass a fake.
export type Host = {
  run: (argv: readonly string[], opts?: { env?: Record<string, string> }) => Promise<{ exitCode: number; stdout: string }>
  fetch: (url: string, init?: { headers?: Record<string, string> }) => Promise<{ status: number; ok: boolean; text: string }>
  env: (name: string) => Promise<string | undefined>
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
export type Pipelines = Record<string, PipelineEntry[] | PipelineEntry>
