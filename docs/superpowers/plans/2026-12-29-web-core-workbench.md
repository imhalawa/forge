# Web as Core, Plugins as Views: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Forge's page is a core part that gives layout, tokens, navigation, interaction and state; every view
on it belongs to a plugin, as in VS Code.

**Architecture:** `plugins/web` becomes `packages/web`, hosted by the core process. Plugins declare what they
add in their manifest. A view is either rows the shell draws, or a browser module the plugin ships.

**Tech Stack:** Bun, TypeScript, React 19, Fluent UI, Monaco (in the review view only).

**Spec:** this document, "Design". It replaces, in the 2026-12-22 plugin design, "web pages are not in the core"
and "web is a plugin".

## Design

### Layout the shell owns
| Region | Holds | Shell behaviour |
|---|---|---|
| Ribbon (left edge) | one icon per plugin area, then News, Plugins | order, current, badge |
| Left pane | the ribbon item's view, quick buttons on top | collapse, resize |
| Centre | tabs and pages | routes, open and close |
| Right pane | a plugin view, chat first | collapse, resize |
| Bottom panel | tabs | collapse |
| Status bar, toasts, switcher | shell only | |

### Core and plugin
| Shell (`packages/web`) | Plugin |
|---|---|
| Tokens, shared components, layout | Its views and pages |
| Routes, tabs, history, shortcuts | Which addresses its page opens |
| Active task and part, kept view state | Its data: queries, commands, events |
| Calls, live events, notifications, confirm | What to announce |

### What a plugin declares
```ts
contributes?: {
  ribbon?: { id: string; title: string; icon: string; left?: string; page?: string }[]
  views?: {
    id: string; title: string; icon: string
    where: 'left' | 'right' | 'bottom' | 'page'
    rows?: string
    module?: string
    opens?: string
  }[]
  quickActions?: { ribbon: string; title: string; icon: string; run: string }[]
}
```
A view has exactly one of `rows` (a query that returns rows; the shell draws them) or `module` (a file in the
plugin). `opens` is an address prefix this page view shows.

### What a module view gets
```ts
export type Shell = {
  call: <T>(method: string, params: Record<string, unknown>) => Promise<T>
  on: (events: string[], listener: (event: CoreEvent) => void) => () => void
  open: (address: string) => void
  active: () => { task?: string; part?: string }
  keep: <T>(key: string, initial: T) => [T, (next: T) => void]
  confirm: (question: string) => Promise<boolean>
  notify: (text: string, address?: string) => void
}
export type ViewProps = { shell: Shell; address?: string }
```
The shell loads it with `import('/plugins/<id>/<version>/<file>.js')`. The plugin builder points `react`,
`react/jsx-runtime` and `@imhalawa/forge-web/ui` at what the shell already loaded, so there is one React and one
set of tokens. A module view runs with the page's full access: no sandbox, so install only plugins you trust.

### Who owns what
| Today | Owner |
|---|---|
| Tabs, panes, switcher, Plugins, settings, News, toasts, Activity tab, plain row pages | shell |
| Tasks list, task page, Home | `delivery` |
| Chat pane, Agents tab, Steps tab, new-session form | `claude` |
| Review page, diff, threads | `git` (open choice 1) |
| Rows for tickets, changes, deploys, tests, metrics | each plugin, as today |

**Tasks list: parent tasks only.** No parts and no agent rows: parts are on the task page, agents are in the
Agents tab. A parent keeps the standing of its parts, so a part that waits on you still shows.

### Open choices
1. **Review owner.** `git` (recommended: all review queries and stored reviews are there) or a new `review`
   plugin (a cleaner "diff viewer", at the cost of moving stored reviews).
2. **Where the server runs.** Inside the core process (recommended: least code, no second protocol) or as a
   supervised child (a page-server crash then cannot stop agents).

## Global Constraints
- Every current behaviour stays, except what "Tasks list: parent tasks only" removes.
- Each phase deletes what it replaces. Never two live ways.
- `packages/core` names no vendor. `packages/web` ends with no plugin id and no plugin query name.
- Design tokens only; text 13px+ at 4.5:1; controls named and 24px+; 8px between elements.
- No comments in TypeScript, lines up to 120, files up to 200 lines.
- Made-up sample names (`acme-api`, `Widget`). Commit straight to `main`, own files only, no attribution line.
- Start only on a clean `plugins/web`: moving the folder collides with uncommitted work there.

## Review Focus
1. An old page link or bookmark still opens the same thing.
2. The access key and port survive the move, so kept browser state is not lost.
3. A plugin switched off removes its ribbon items and views; the rest keeps working.
4. A module view that throws or fails to load shows a message in its own region only.
5. `bun run start` on an existing `~/.forge` with the old `web` plugin recorded starts clean.

## Phases
| # | What | Done when |
|---|---|---|
| 1 | Web moves into core, same page | page, links and live updates work; `plugins/web` is gone |
| 2 | Manifest `contributes`, ribbon, left pane, quick buttons, row views | ribbon comes only from manifests; `views` and `read-view` removed |
| 3 | Module views and the shell API, proven on review | review is shipped by `git`; no review code in `packages/web` |
| 4 | Tasks, task page and Home move to `delivery` | the list shows parent tasks only; no task code in `packages/web` |
| 5 | Chat, Agents, Steps move to `claude` | the right pane comes from a manifest |
| 6 | Enforce the boundary | `tools/check.ts` fails on a plugin id or query name in `packages/web` |

Phases 2 to 6 each get their own plan when the one before is done.

## Phase 1 tasks

### Task 1: The core can host the page

**Files:**
- Create: `packages/web/package.json`, `packages/web/src/start-web.ts`, `packages/web/test/start-web.spec.ts`
- Move (`git mv`): `plugins/web/src/adapters/*` to `packages/web/src/adapters/`

**Interfaces:**
- Produces:
  `startWeb(options: { port: number; dataFolder: string; pageFolder: string; call: Call }): WebServer`,
  where `WebServer` is today's `{ url, key, link, tell, stop }` and `Call` is today's type in `core-calls.ts`.

- [ ] **Step 1: Write the failing test**
  ```ts
  test('keeps the key of an existing data folder', () => {
    const first = startWeb({ port: 0, dataFolder, pageFolder, call })
    first.stop()
    const second = startWeb({ port: 0, dataFolder, pageFolder, call })
    expect(second.key).toBe(first.key)
    expect(second.link()).toContain(`#key=${first.key}`)
    second.stop()
  })
  ```
- [ ] **Step 2:** `bun test packages/web` fails: `startWeb` is not defined.
- [ ] **Step 3:** Implement `startWeb` over the moved `startServer`.
- [ ] **Step 4:** `bun test packages/web` passes.

No commit yet: Task 2 makes it the only way, in one commit.

### Task 2: Switch over and delete the plugin

**Files:**
- Move: `plugins/web/page` to `packages/web/page`, `plugins/web/test` to `packages/web/test`,
  `plugins/web/build.ts` to `packages/web/build.ts`, `plugins/web/GLOSSARY.md` to `packages/web/GLOSSARY.md`
- Modify: `packages/core/src/main.ts` (start the web, pass events to `tell`), the core method table (add
  `web.link`), `tools/start-forge.ts`, `plugins/claude-mod/src/pane/node-actions.ts`, `tools/build-plugins.ts`
  (also build the page to `dist/web`), `tools/check.ts` (`PAGE_TYPES` path), root `package.json`
- Delete: `plugins/web`

**Interfaces:**
- Consumes: `startWeb` from Task 1.
- Produces: core method `web.link`, input `{ about?: string }`, output `{ url: string }`. It replaces the query
  `read-web-link`. Port: `web.port` in `~/.forge/config/core.json`, taken once from the old web plugin setting.
  Data folder: the one the `web` plugin used, so the key stays.

- [ ] **Step 1: Write the failing test** in `packages/core/test/web-link.spec.ts`: `web.link` answers a `url`
  starting `http://127.0.0.1:`, and with `{ about: 'work:acme-1' }` the url contains `about=work%3Aacme-1`.
- [ ] **Step 2:** Run it: fails with an unknown method.
- [ ] **Step 3:** Make the moves and edits above. On start, the core drops the stored record of a plugin named
  `web`, so it is not reported as missing.
- [ ] **Step 4:** `bun run check` passes. `grep -rn "read-web-link\|plugins/web" tools packages plugins` finds
  nothing.
- [ ] **Step 5:** `bun run stop && bun run build-claude && bun run start`. The printed link has the same key
  and port as before; open Home, a task, a review and News; send a chat message and see it arrive live.
- [ ] **Step 6:** Commit: `Make the web page part of the core`.
