# Web State Store: Implementation Plan

**Goal:** one Redux Toolkit store for the web page; plugins refresh it with `core.changed(address)`.

**Spec:** `docs/superpowers/specs/2026-12-29-web-state-store-design.md`

## Rulings
- Every event still fetches every query again. A query is narrowed to its addresses only after every cause of its
  change is shown to publish that address. `core.changed(address)` is the narrow path from the start.
- The plugin call is `core.changed(address)`, sending `view-updated`, which no plugin has to describe.
- `2026-12-29-web-core-workbench.md` moves `plugins/web` to `packages/web`. The store goes first, in `plugins/web`,
  and moves with it.

## Tasks
1. SDK and core: `core.changed(address)`. Test: `packages/core/test/changed.spec.ts`.
2. Web server: each message carries `{ name, address }`. Test: `plugins/web/test/event-stream.spec.ts`.
3. After `plugins/web/page` is committed by its current editor: add `@reduxjs/toolkit` and `react-redux`; `useAsked`
   and the `Tick` context become RTK Query (`currentData`, delayed invalidation, `undefined` answered as `null`,
   refetch on mount); `use-history` and `use-notices` move too.
4. `useKept` becomes a slice with the same `forge-web-*` keys and JSON; picked session and review layout join it.
5. Narrow queries by address where ruling 1 allows. Parse the event stream up to `\n\n`, and collect every event of
   the settle window.
