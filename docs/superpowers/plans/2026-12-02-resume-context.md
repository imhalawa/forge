# Resume Context Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new session in a repo or worktree that belongs to a run in flight tells the agent which ticket, lane and state it is in, without the person typing `/forge`.

**Architecture:** The pane already finds the run for a session (`current()` in `hooks/lens/registry.ts`: named ticket, then the branch's ticket key, then runs touching the session's place). This plan gives the agent the same answer: a pure function builds one line, and a `prompt.compose` hook adds it to the system prompt as a session-scoped section.

**Tech Stack:** TypeScript mod (`hooks/`), tests with `claude-code/testing`, run by `claude plugin test .`; type-check with `tsc -p .`.

**Spec:** `~/Github/Acme/workspaces/GLOSSARY.md` (Resume, Mission state) and `docs/adr/0005`, `0007` there. Code still says "ticket" where the glossary says "mission"; renaming is out of scope.

## Global Constraints

- Do not commit; leave commits to the person. The repo already has an unrelated uncommitted change in `skills/cq-dotnet/references/build.md`; do not touch it.
- The line goes in a `session`-scoped section, never `shared`, so it does not break the prompt cache.
- Read registries through the existing `registries` atom; do not read files in the hook.
- Match only what `current()` already matches. No new matching rules in this plan.

## Review Focus

- A finished run (`isActive` false) sits in the registry folder: the line must not appear.
- Two active runs touch the same place: the most recent one is named, and the line says how many others exist.
- A branch carries the parent key but no sub-task: the line shows the lanes under the session's place, or the run's lane counts when none match.
- A corrupt or missing registry: no line and no error (`parseRegistry` already returns `undefined`).
- A session with no match: the system prompt is unchanged.

---

### Task 1: `resumeLine`

**Files:**
- Modify: `hooks/lens/registry.ts` (append after `current`, line ~193)
- Test: `hooks/lens/registry.test.ts`

**Interfaces:**
- Consumes: `current(regs: Registries, ticket?: string)`, `isActive(registry)`, `relevant(regs)`, `touches(path, registry, place)`, `nameOf(registry, key, lane)`.
- Produces: `resumeLine(regs: Registries, ticket?: string): string | undefined`.

- [ ] **Step 1: Write the failing tests** in `registry.test.ts`, using the existing `regs` and `withLane` helpers and `REGISTRY` fixture:
  - `resumeLine returns undefined when no run matches` (`NO_REGISTRIES`).
  - `resumeLine returns undefined for a finished run` (every lane `merged`).
  - `resumeLine names the ticket, its title and the lane under the place` (assert the string contains `PROJ-1`, the plan title and the lane's state).
  - `resumeLine counts other active runs touching the place` (two registries; assert it contains `1 other`).
  - `resumeLine uses the named ticket over the most recent run` (pass `ticket`).
- [ ] **Step 2: Run** `claude plugin test .` and expect the new tests to fail with `resumeLine` not exported.
- [ ] **Step 3: Implement** `resumeLine`. Start from `current(regs, ticket)`; return `undefined` when it is missing or `!isActive`. Text is one line, starting `forge:`, naming the ticket key, the plan's parent title, the lanes touching `regs.place` (each as `nameOf` plus state), and `N other active run(s)` when `relevant(regs)` has more. End with ``run `/forge <key>` to continue``.
- [ ] **Step 4: Run** `claude plugin test .` and expect all pass.

### Task 2: `prompt.compose` hook

**Files:**
- Modify: `hooks/register.tsx` (inside `register`, after the `prompt.submit` hook, line ~205)
- Test: `hooks/lens/scenarios.test.tsx`

**Interfaces:**
- Consumes: `resumeLine` (Task 1), the `registries` and `lens` atoms and `read($, atom)` already used in `prompt.submit`.
- Produces: a `prompt.compose` hook adding `{ id: 'forge:run', text, scope: 'session' }` to `next(e).sections`.

- [ ] **Step 1: Read** how `scenarios.test.tsx` drives a hook, and write the failing scenario in that style: with a matching registry the composed `sections` end with id `forge:run`; with none, `sections` equals what `next` returned.
- [ ] **Step 2: Run** `claude plugin test .` and expect the scenario to fail.
- [ ] **Step 3: Implement** the hook: `const out = await next(e)`; compute the line from `read($, registries)` and `(await read($, lens)).ticket`; return `out` unchanged when the line is `undefined`.
- [ ] **Step 4: Run** `claude plugin test .` and `tsc -p .`; expect both clean.
- [ ] **Step 5: Check by hand.** Start `claude --plugin-dir ~/Github/imhalawa/forge` in a worktree listed in `~/.claude/forge/PROJ-10320.json`, ask "what ticket is this session on?", and expect the agent to answer without `/forge`. Report what it said.

### Task 3: Ticket links stop doubling `/browse/`

**Files:**
- Modify: `hooks/lens/links.ts:15-16` (`ticketUrl`)
- Test: `hooks/lens/registry.test.ts` (it already imports from `./links`)

**Interfaces:**
- Consumes: none.
- Produces: `ticketUrl(trackerUrl: string | undefined, key: string): string | null`, unchanged signature.

- [ ] **Step 1: Write the failing tests:** `ticketUrl accepts a base that already ends in /browse/` asserts `ticketUrl('https://x.atlassian.net/browse/', 'PROJ-1')` equals `'https://x.atlassian.net/browse/PROJ-1'`; `ticketUrl accepts a bare base` asserts `ticketUrl('https://x.atlassian.net', 'PROJ-1')` gives the same string; `ticketUrl rejects a non-https base` asserts `null`.
- [ ] **Step 2: Run** `claude plugin test .` and expect the first test to fail with `.../browse/browse/PROJ-1`.
- [ ] **Step 3: Implement:** strip trailing slashes and one trailing `/browse` from the base before appending `/browse/${key}`.
- [ ] **Step 4: Run** `claude plugin test .` and expect all pass.

## Not in this plan
- A configurable branch pattern, matching by open PRs, and a status for each phase: deferred, one user.
- The two-plugin spike for calling a skill by `plugin:skill` name: separate, needs two throwaway plugins, no forge code.
- Renaming "ticket" to "mission" in code.
