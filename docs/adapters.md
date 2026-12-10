# Adapters: live status under every PR

Status: draft for review. Nothing here is built.

## Problem

Forge reads two outside systems, and it does so in two different ways.

| System | Read by | Cadence | Result |
|---|---|---|---|
| GitHub (checks, reviewers, size) | The mod: `gh pr view` in `hooks/register.tsx` `ask()` | 1 minute | `signals` atom, drawn under each PR |
| TeamCity (deploys) | A model session (`forge:deploy watch`) | 3 minutes, only while that session lives | `deploy` in the registry, drawn as the Deploy section |

The second path is the weak one. It costs model turns, needs a watcher session, stops when the session dies, and stays empty for any repo with no `pipelines.json` entry. Deploy status also sits apart from the PR it belongs to.

## Goal

1. One seam for outside systems: an adapter. GitHub is the first, TeamCity the second.
2. The mod polls adapters itself, with no model in the loop.
3. Each PR row shows its own deploy state per environment. The Deploy section goes.

## Shape

```
              ┌── github adapter ──→ checks, reviewers, mergeCommit, mergedAt
 poller ──────┤
 (mod, timer) └── teamcity adapter ─→ deploy per environment (needs mergeCommit)
                         │
                         ▼
        facts atom  { [prUrl]: { github?, deploy? } }   ← the pane draws from this
                         │
                         ▼
        forge store (SQLite, via the forge MCP)          ← the conductor reads this
```

The adapters run in order, so the TeamCity adapter receives what the GitHub adapter found for that PR.

## The adapter contract

```ts
type Adapter<F> = {
  id: string                                        // 'github' | 'teamcity'
  // Can this adapter answer for the PR? A repo with no pipeline mapping answers 'unmapped', not an error.
  applies: (pr: PrRef, ctx: Ctx) => boolean
  // One read. Returns the facet, or why not. Never throws.
  read: (pr: PrRef, ctx: Ctx) => Promise<Result<F>>
  // How soon to read again, given what it just found.
  next: (facet: F | undefined) => number            // ms
}
type Result<F> = { ok: true; facet: F } | { ok: false; why: 'unmapped' | 'notoken' | 'unauthorised' | 'unreachable' | 'unknown'; detail?: string }
type PrRef = { url: string; repo: string; number: number; github?: GithubFacet }
type Ctx = { $: Host; map: Pipelines; now: number }
```

`Host` is the narrow set of calls an adapter may use (`process.run`, `mcp.call`, `http.fetch`, `fs`). Tests pass a fake `Host`. This is the same trick `Io` uses in `hooks/state/registry.ts`.

## The TeamCity adapter

**Input.** `pipelines.json`, as today, plus optional exact build configuration ids per environment:

```json
{ "<repo folder>": [ { "server": "...", "project": "...", "track": "...",
    "environments": { "testing": "<buildTypeId>", "acceptance": "<id>", "production": "<id>" } } ] }
```

Without `environments`, the adapter lists the project's build configurations once and matches the environment names in them. It writes the match back into the file, so you can read and correct it. Never a silent guess on every poll.

**Rule per PR and environment.** The same rule `forge:deploy` follows today, now in code:
- The PR's merge commit comes from the GitHub adapter (add `mergeCommit,mergedAt` to its fields).
- A build contains the PR when the merge commit is its revision or an ancestor of it (`git merge-base --is-ancestor`, after one `git fetch` per repo per cycle).
- `done`: a finished, successful build contains it. `running`: one runs. `queued`: one waits. `failed`: a build that contains it failed. Otherwise `pending`.
- `waiting`: merged more than 30 minutes ago, nothing running or queued, no build contains it.
- A repo with several tracks is in an environment only when every track is.

**Facet.**
```ts
type DeployFacet = { tracks: { name?: string; env: Record<Environment, { state: StepState; build?: { number: string; url: string } }> }[] }
```

**Transport, in order of preference.**
1. `$.mcp.call` on the TeamCity MCP server. TeamCity 2026.2 has it built in (`/app/mcp`), read-only tokens are the documented setup, and the engine holds the credentials, so the mod never touches a token. Source: the Hosting & Deployment page "TeamCity MCP Server: Claude Code or GitHub Copilot".
2. `$.http.fetch` on `/app/rest/builds` with a read-only token the user supplies.
3. The `teamcity` CLI through `$.process.run`.

I have not verified the MCP tool names. The server is not connected in this session. The first task is to read them from `/mcp`.

## Live mode

- Poll every 30 seconds while any PR has a build `running` or `queued`, every 3 minutes while a merged PR still waits for a build, and stop for a PR whose environments are all `done`.
- Each adapter reads once per project per cycle (one builds query per build configuration), not once per PR.
- Errors back off (30 s, 1 min, 5 min) and show once as a muted chip on the pane ("TeamCity: not signed in"), never once per PR.
- The Refresh button calls `pollNow()` for every adapter. The message to a watcher session goes away.

## What the person sees

Under each merged PR, one line:

```
├─[●] Add the new stream queue  #214
│       testing ✓  acceptance ◐ 14:02  production ◌
```

- `✓` done, `◐` running, `…` queued, `✗` failed, `◌` pending, `!` waiting (amber: nobody started it).
- Each state is a link to the build.
- A PR not yet merged shows no deploy line.
- A repo marked `{ "none": true }` in `pipelines.json` has no CI/CD: the read answers `none` without calling TeamCity, and the pane says there is no deploy to follow.
- A repo with no mapping shows `no pipeline mapped` and a button that opens `pipelines.json`.
- The Deploy section leaves the pane and the card templates. The `deploy-failed` card stays.

A sub-task is live when every one of its PRs is `done` in the last environment. That rule moves from the skill into a `liveSubTasks(facts)` function the pane and the conductor share.

## How the conductor learns

The conductor is a model. It cannot read an atom. The mod writes each fact to the forge store (see `docs/store-and-mcp.md`) and the conductor reads the same `status` the pane draws. Transitions drive three things:
- OS notification (as `transitions()` does now): "Add the new stream queue is live in production".
- A `failed` or `waiting` state shows as a finding the next time the person runs `/forge`.
- `mergeAfter` (merge only once that PR is deployed there) reads the same status.

## Skills that change

| Skill | Change |
|---|---|
| `deploy` | Shrinks. Drops the watcher, the 3-minute loop and `merge deploy`. Keeps: read the status file, ask for the missing mapping, show `deploy-failed` and `waiting` findings. |
| `forge`, `verify` | The gate "every sub-task live in production" reads the status file. |
| `ship`, `implement` | None. |
| `registry.py` | `watchers.deploy` and `deploy` are read as a fallback for one release, then removed. |

## Plan

1. **Seam.** Add the adapter contract and move the `gh` poll behind it. No visible change; the existing tests stay green.
2. **TeamCity adapter.** Fixtures recorded from the real server, then the rule, the status file and `registry.py status`. Tests per state, including a build that ran before the merge, a failed build, a squash merge and several tracks.
3. **UI.** The per-PR deploy line, the mapping chip, Refresh; remove the Deploy section.
4. **Skills.** Shrink `deploy`, move the gate, remove the watcher. Update `docs/design.md`.

## Open decisions

| Decision | Recommendation |
|---|---|
| Transport | The MCP server first, if its tools return builds with revisions. Else REST. |
| Environment mapping | Exact ids in `pipelines.json`, auto-filled once and written back. |
| Where adapters live | In the forge mod (`hooks/adapters/`). A separate plugin only if a second consumer appears. |
| Next adapters | Jira (ticket and sub-task status), then Datadog (Verify's post-deploy events). Same contract. |

## Not covered

- Forge still never starts, approves or re-runs a deploy. Adapters only read.
- I could not find what Nas built for TeamCity. This design does not depend on it. If it is a reusable script or tool, it may replace the transport.

## File layout

Before the move, `hooks/lens/` mixed three jobs: reading state, reading GitHub, drawing. Adapters would be a fourth. Split by job, one direction of dependency: `adapters → state → views`.

```
hooks/
├── hooks.json
├── register.tsx            wiring only: events, command, tool, timers
├── adapters/               outside systems (new)
│   ├── adapter.ts          the contract, Result, Host
│   ├── poller.ts           timers, backoff, pollNow, writes facts through the forge MCP
│   ├── facts.ts            Facts types, liveSubTasks()
│   ├── github/             adapter.ts, parse.ts (from signals.ts), tests
│   └── teamcity/           adapter.ts, rule.ts, pipelines.ts, tests, fixtures/
├── state/                  what forge knows, no drawing
│   ├── registry.ts         registry reader (from lens/registry.ts)
│   ├── report.ts           forge_report reducer (from lens/state.ts)
│   └── tree.ts
├── views/                  what is drawn
│   ├── pane.tsx  tracker.tsx  card.tsx  band.tsx  templates.tsx  links.ts
│   ├── design.ts  icons.ts  LICENSE-tabler  fixtures.ts
│   └── *.test.tsx
└── kit/                    unchanged: surface-agnostic components
scripts/  tests/            Python: registry, resume, route, keys
skills/   evals/            unchanged
docs/     design.md  adapters.md
```

Step 0 of the plan is this move on its own: `git mv`, fix imports, no behaviour change, 178 tests stay green. Commit the pending work first, so the move is a clean diff.
