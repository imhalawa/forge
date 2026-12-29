# Web as Core, Plugins Enrol Themselves: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Forge's page is a core part that owns layout, tokens, navigation, interaction and state. Plugins enrol
themselves in every place of it, as in VS Code, through a controlled API.

**Architecture:** `plugins/web` becomes `packages/web`, a
process the core starts and restarts, using the core's public API like any other client. Plugins declare what they add in
their manifest. A view or widget is either rows the shell draws, or a browser module the plugin ships.

**Tech Stack:** Bun, TypeScript, React 19, Fluent UI, Redux Toolkit (`@reduxjs/toolkit`, `react-redux`), Monaco (review
view only).

**Spec:** this document, "Design". See "Documents this plan changes".

**Builds on:** `docs/superpowers/specs/2026-12-29-web-state-store-design.md` and
`docs/superpowers/plans/2026-12-29-web-state-store.md`. The store goes first and moves with the folder. From Phase 3
this plan replaces the design's "plugin code running in the page" out-of-scope line.

## Design

### Layout the shell owns
| Region | Holds | Shell behaviour |
|---|---|---|
| Top bar | brand, back, forward, Search (⌘K), plugin actions, layout toggles | built in `cf1933a` |
| Ribbon (left edge) | Home (from `home`), Work, plugin areas, Plugins pinned at the bottom | current, badge, tooltips |
| Left pane | the ribbon item's view container, quick buttons on top | toggle, resize |
| Centre | tabs and pages | routes, open and close, five tabs at most |
| Right pane | plugin view containers, chat first | toggle, resize, overlay under 1100px |
| Bottom panel | plugin views as tabs | toggle, resize |
| Status bar | plugin items at the left, News bell at the right | always shown |
| Toasts, desktop notifications, switcher, confirm | | shell only |

Shell rules, all current behaviour:
- Work opens the last open task page.
- The left pane keeps its last container when the current ribbon item has none. A page view may hide it (`hides`).
- The top-bar toggles show and hide each pane; the left toggle is absent under 1100px. A hidden
  bottom panel takes no space.
- The bottom panel opens on Agents when a task is open, else on Activity. A review keeps its own open state, closed at
  first.
- A review's file list is the `review` plugin's left pane view: the same island, toggle, divider and kept width as
  the Tasks list. Full layout and under 1100px keep it beside the diff; zen hides it.
- The chat pane is 220px wide while there is no session. Under 1100px it overlays the page and has a close button.
- In a review's full and zen layouts the chat is reached by a round button, and Escape leaves the layout.
- Several containers in the right pane, and several views in the bottom panel, are tabs, ordered by `order`, then
  plugin name. The shell keeps the chosen tab.

### Side panes hold view containers
The model is VS Code's Explorer: several plugins share one pane.
- A side pane (left or right) shows one view container, with a title and a "..." menu.
- The container stacks sections that any plugin adds, ordered by `order`, then plugin name.
- Each section has a header, collapses, resizes against its neighbours, and shows its own header actions and "..."
  menu. The user hides and reorders sections from the menus and by moving a header, by pointer or by keys.
- Collapsed, size, order and hidden state are kept per container.
- Every region's content follows the active page and the plugin that owns it. A section may name the pages it applies
  to; on any other page it shows its empty content.
- Empty content is text, links and buttons that run a command or open an address, such as "No folder is open yet" with
  "Open folder" and "Clone repository". Plugins declare it, several may add entries to one section, and the shell
  draws it.

### Every island is resizable
| Island | Limit |
|---|---|
| Left pane, right pane | 200px to the smaller of 45% of the window, 1200px, and what leaves the centre 480px |
| Sections in a side pane | their header to what leaves the other open sections their headers |
| Bottom panel | 96px to 60% of the window height |
| `home` widgets | one or two columns wide; one column only under 1100px |

The centre takes what is left. Dividers work by pointer and by arrow keys, and double-click restores the usual size.
Under 1100px panes overlay and are not resized. The ribbon, top bar and status bar are chrome, not islands.

### Home is a plugin
`plugins/home` owns the `#/home` page: the grid, dragging, widget widths and the saved order. It can be switched off,
updated or replaced like any plugin. Its sections are widgets that other plugins provide.
- Widgets are islands in two columns, one column under 1100px.
- Drag a widget by its header to move it. A focused header handle moves with the arrow keys. No animation.
- A header button switches a widget between one and two columns.
- Order and size are kept with `useKept`. A new widget goes to the end.
- With no widget enrolled, Home says so and links to Plugins.
- With `home` switched off, `#/home` opens Work, and the ribbon shows no Home. `#/home` stays where the last closed tab
  and a key link land.

"Needs you" is a `home` widget: it merges every plugin's `needsYou` answers into one list with one count, the first
action main. The status bar's "need you" count stays in the shell and reads the same answers.

`home` gets other plugins' parts only through `Shell`: `useWidgets()` lists the enrolled widgets, `shell.Widget` draws
one by id (rows or module, in its own error boundary), and `useNeedsYou()` answers the merged `needsYou` rows. `home`
never imports another plugin's module or names its queries. No widget settings, no second Home page, and no adding or
removing single widgets.

| Today on Home | Becomes |
|---|---|
| Needs you, asking agents, its count and buttons | `home` widget, fed by `needsYou` from `tree` and `claude` |
| Active work (shown when the left pane is closed or nothing is active), "Start new work" | `tree` widget |
| Parts of the active work (shown when the left pane is closed) | `tree` widget |
| Pull requests merged each week | `github` widget |

### Core and plugin
| Shell (`packages/web`) | Plugin |
|---|---|
| Tokens, shared components, layout | Its views, pages and widgets |
| Routes, tabs, history, shortcut handling | Which routes and addresses its pages take |
| Active task and part, kept view state | Its data: queries, commands, events |
| Calls, live events, notifications, confirm | What to announce, with the words |

### What a plugin declares
```ts
type Run = { command: string } | { address: string }
type Drawn = { rows: string } | { module: string; style?: string }

contributes?: {
  ribbon?: { id: string; title: string; icon: string; left?: string; page?: string; badge?: string; order?: number }[]
  containers?: { id: string; title: string; icon: string; where: 'left' | 'right'; order?: number }[]
  views?: (Drawn & {
    id: string; title: string; icon: string
    in?: string
    where?: 'bottom' | 'page'
    pages?: string[]
    actions?: (Run & { title: string; icon: string })[]
    menu?: (Run & { title: string })[]
    route?: string
    opens?: string[]
    accepts?: string
    hides?: ('left' | 'right' | 'bottom')[]
    tabbed?: boolean
    order?: number
  })[]
  empty?: { view: string; text?: string; actions?: (Run & { title: string; as: 'link' | 'button' })[] }[]
  widgets?: (Drawn & { id: string; title: string; icon: string; size: 1 | 2 })[]
  quickActions?: (Run & { container: string; title: string; icon: string })[]
  topActions?: (Run & { title: string; icon: string })[]
  status?: { id: string; query: string; view?: string }[]
  shortcuts?: (Run & { keys: string; title: string })[]
  newWork?: { command: string; title: string; hint: string; yes: string }[]
  needsYou?: string
  search?: string
  announce?: string[]
}
```
- `Run`: a `command` is asked with a fresh `commandId` and the active address; an `address` is opened.
- A view has exactly one of `in` and `where`: `in` makes it a section of that container, `where` puts it in the bottom
  panel or the centre. `ribbon.left` names a container.
- `pages` lists the routes and page view ids a section applies to; without it, every page.
- `actions` and `menu` are a section's header buttons and "..." entries. `quickActions` are the container's.
- `empty.view` names a section of any plugin; the shell draws the entries in plugin order.
- `rows` is an offered query that returns rows the shell draws. `module` is a file in the plugin.
- `badge` and `status.query` name a query that answers `{ amount, text? }`.
- `route` keeps an old page hash (`work`, `review`). `opens` lists address prefixes, and works for every view:
  opening such an address shows the view and its pane. `accepts` names a query that says whether the view takes one
  address; if it says no, the next view is tried, and the shell's row page is last.
- `newWork`: the shell draws the form from the command's input schema, as the settings form does, and opens the
  `address` it returns. The switcher lists the same entries.
- `search`: a query the switcher asks with the typed text; it answers rows.
- `announce`: events that carry `text`. The shell toasts them, lists them in Activity and News, and needs no module
  loaded.
- A row action is `{ label, command }` or `{ label, open: address }`; the shell takes the icon from the view that
  opens the address.
- Settings keep `settings.schema.json`. Layout toggles come with the region, not from a plugin.

"Controlled" means: everything a plugin adds is declared here, checked when the plugin is added, drawn inside the
shell's own chrome, listed in the add dialog, and gone when the plugin is switched off. What a module does in the
browser goes through `Shell`.

### What a module view gets
```ts
export type Shell = {
  useAsk: <Value>(name: string, address?: string, input?: unknown) => { value?: Value; problem?: Failure }
  ask: <Value>(name: string, address?: string, input?: unknown) => Promise<Value>
  act: <Value>(name: string, address?: string, input?: unknown) => Promise<Value>
  useEvents: (names: string[]) => Told[]
  on: (names: string[], listener: (event: { name: string; address?: string }) => void) => () => void
  useActive: () => { page: string; address?: string; task?: string; part?: string; addresses: string[] }
  useKept: <Value>(key: string, first: Value) => readonly [Value, (next: Value) => void]
  useContext: <Value>(name: string) => readonly [Value | undefined, (next: Value) => void]
  usePanes: () => { left: boolean; right: boolean; bottom: boolean }
  useWidgets: () => { id: string; title: string; icon: string; size: 1 | 2 }[]
  Widget: (props: { id: string }) => ReactNode
  useNeedsYou: () => Row[]
  open: (address: string) => void
  reveal: (viewId: string) => void
  title: (text: string) => void
  layout: (mode: 'page' | 'full' | 'zen') => void
  confirm: (question: { title: string; text: string; yes: string; other?: string }) => Promise<'yes' | 'other' | undefined>
  notify: (text: string, address?: string) => void
}
export type ViewProps = { shell: Shell; address?: string }
```
- `useAsk` is the store's cached query, so two views asking the same thing fetch once. `act` adds the `commandId`.
- `useContext` is the one way views of different plugins share state: the review's attached session, the selected file
  and lines.
- `useKept` keys are `forge-web-<plugin>:<key>`. Views moved out of the shell keep their old keys: `tree-shown`,
  `bottom-shown`, `bottom-height`, `chat-width`, `chat-hidden`, `tree-width`, `tree-hidden`,
  `open-pages`. No plugin can write `forge-web-key`.
- The stream tells `{ name, address }`, never a whole event. A plugin refreshes its own rows with
  `core.changed(address)`; only the names in `told-events.ts` reach the page otherwise.
- `confirm` keeps today's title, button label and second choice ("Approve all" beside "Approve the staged").
- `notify` is for feedback on a user action; anything the plugin wants to announce goes through `announce`.

A module view can call every method the page may call; the manifest's `asks` is not enforced, because one access key
serves the whole page. There is no sandbox, by decision: the plugins are our own code. A plugin uses the manifest and
`Shell` only, never the page's internals; when it needs more, the API is extended.

### Loading a module
- The shell imports `/plugins/<id>/<version>/<file>.js?v=<build stamp>` and links the view's stylesheet. The route
  serves only the built `page/` folder of a running plugin, its chunks and CSS included, refuses `..`, and needs no
  key, like the shell's own files.
- Shared modules: `react`, `react/jsx-runtime`, `react-dom`, `@fluentui/react-components`, `@fluentui/react-icons`,
  `@reduxjs/toolkit`, `react-redux`, `@imhalawa/forge-web/ui`. A builder plugin resolves each to a virtual module that
  reads `globalThis.forgeShared[name]`, built with `process.env.NODE_ENV` set to `"production"`. `external` and import
  maps do not work under the page's `script-src 'self'`. The policy does not change.
- Stylesheets use the CSS variables of `app.css`; class names start with the plugin id.
- A module has no top-level side effects. When a loaded plugin is updated or switched off the shell unmounts its views
  and asks for a reload, after a confirm when a view reports unsaved text. The stylesheet is removed.
- Each view and widget sits in its own error boundary. It catches render errors and a failed `import()`; a view shows
  errors from its own handlers and promises.
- `readPlugin` refuses a `module` or `style` that is missing or outside the plugin folder.

### Who owns what
| Today | Owner |
|---|---|
| Top bar, tabs, panes, switcher, Plugins, settings, News, toasts, Activity tab, row pages, `#/open` page, one-address outline page, round chat button, count in the tab title | shell |
| Home page, widget grid, Needs you | `home` (new) |
| Tasks list, task page, Active work and Parts widgets | `tree` |
| Chat pane, Agents tab, Steps tab, new-session form, attach a session under another, agents count in the status bar | `claude` |
| Review page, file list (left pane view), diff editor, threads, approvals, asking an agent to review, Review buttons on task and row pages | `review` (new) |
| Working folders, changed files, reading a diff, staging, commit, push, rebase, worktrees | `git` |
| "Create a ticket" form | `jira` |
| Merged-each-week widget | `github` |
| Words for Activity, News and toasts per event | the plugin that sends the event |
| Rows for tickets, changes, deploys, tests, metrics | each plugin, as today |

`review` is its own plugin and `git` only enables it. `review` draws the diff and keeps the review; it asks `git` for
folders, diffs and staging, and `claude` for the agent that reviews, through their offered queries and commands. Any
other plugin joins a review the same way: it asks `review`'s commands (`suggest-review-comment`) and listens to its
`review-*` events. `review` names no vendor, and `git` knows nothing of reviews.

The tasks come from `tree` (`tree:work`), which follows every `work.contains` link, so `tree` owns them, not
`delivery`.

Plugins depend on each other's data:
- Chat picks its session from the active task's addresses (`tree`), links, and the review's session (`review`).
- Task rows and Needs you show agents that ask (`claude`).
- The chart reads `change-updated` (`github`).
- The new-session brief takes the page, address, folder, branch, file and lines (`review`).

Code that several of these use stays in `packages/web`, exported from `@imhalawa/forge-web/ui`: `session.ts`,
`work-item.ts`, `work-row.tsx`, `use-sessions.ts`, `needs.ts`.

**Tasks list: parent tasks only.** No parts and no agent rows: parts are on the task page, agents are in the Agents
tab. A parent keeps the standing of its parts, so a part that waits on you still shows. The open task's row is marked
current. Two shortcuts go: opening a part in one click, and opening an agent's chat from the list.

### Old links
Every hash stays: `#/home`, `#/work[/<address>[/<part>]]`, `#/review/<address>`, `#/view/<plugin:view>`,
`#/open/<address>`, `#/plugins`, `#/notices`, and `/#key=…&about=…`. `tree` takes `route: 'work'`, `review` takes
`route: 'review'`, `home` takes `route: 'home'`. A new
plugin page is `#/view/<plugin:view>/<address>`. `#/open` tries the review first, then the
task page, as today. Saved tabs in `open-pages` keep working.

### Documents this plan changes
- `2026-12-22-forge-plugins-design.md` (untracked; its owner commits it): "Not in the core … web pages" and "plugin;
  runs its own local page server", goal 2 (everything is a plugin), 5.1 (the web plugin serves the app), 7.4,
  `web.link@1` offered by `forge-web`, every `plugins/web` row, "web as a plugin" in the phases, and
  `forge-review-plugin` (now `review`) with its open point 1.
- `2026-12-29-live-review-design.md`, "Who does what": threads and live diff become `review`, chat tabs and the session
  brief `claude`.
- `2026-12-29-web-state-store-design.md`: the event list moves to `packages/web/src/adapters/told-events.ts`; picked
  session and review layout stay in the shell store and are read through `useContext` and `layout`.
- `2026-12-29-home-plugin-design.md`: folded into "Home is a plugin" above.
- `plugins/web/GLOSSARY.md` (Phase 2): View means any region a plugin fills; add Widget; "pages" for routes; Notice
  stays the word for what News lists.

## Global Constraints
- Every current behaviour stays, except what "Tasks list: parent tasks only" removes.
- Each phase deletes what it replaces. Never two live ways.
- `packages/core` names no vendor. `packages/web` ends with no plugin id and no plugin query name.
- Design tokens only; text 13px+ at 4.5:1; controls named and 24px+; 8px between elements; no motion.
- Every plugin, shipped or added, complies with the shell's layout. Its UI appears only in the shell's regions, through
  the manifest and `Shell`. It uses the shell's islands, side-pane sections and design tokens, and draws no sidebar,
  toolbar, pane or resizer of its own.
  - Enforced on add: the manifest can name only the shell's regions, an unknown key is refused, and `readPlugin`
    refuses a stylesheet with a colour literal, text under 13px, a viewport unit or a selector that does not start with
    the plugin id.
  - Enforced in Phase 7: `tools/check.ts` runs the same stylesheet rules over every shipped plugin, and fails a view
    that draws a `role="separator"`, `"toolbar"` or `"complementary"` element or imports the page's internals.
- No comments in TypeScript, lines up to 120, files up to 200 lines.
- Made-up sample names (`acme-api`, `Widget`). Commit straight to `main`, own files only, no attribution line.
- Start only when the state-store work is committed and `plugins/web` is clean.

## Review Focus
1. An old page link or bookmark still opens the same thing.
2. The access key, port and kept browser state survive the move.
3. A plugin switched off or updated takes its items, views and widgets with it, without losing unsent review text.
4. A module that throws or fails to load shows a message in its own region only.
5. `bun run start` while an older Forge runs, or on a `~/.forge` with the old `web` plugin recorded, starts clean.
6. A web process that dies comes back with the same key; a core that stops leaves none behind.

## Phases
| # | What | Done when |
|---|---|---|
| 0 | Check passes, centre keeps its width | `bun run check` passes; no pane squeezes the centre under 480px |
| 1 | Web becomes a core part, same page | any client can follow events; the page works; `plugins/web` is gone |
| 2 | `contributes`: ribbon, left pane, quick and top actions, status items, rows, search, new work, needs you, announce | every plugin area except Home and Work comes from a manifest; `views` and `read-view` are gone |
| 3 | Module views and `Shell`, proven on review | `review` ships the review; no review name or class in `packages/web` |
| 4 | `home` plugin with widgets; needs Phase 3's plugin-drawn pages | Home comes from `home` and its sections from manifests; they can be dragged and widened; with `home` off `#/home` opens Work |
| 5 | Tasks and task page move to `tree` | the list shows parent tasks only; no task code in `packages/web`; Work comes from a manifest |
| 6 | Chat, Agents, Steps move to `claude` | the right pane comes from a manifest |
| 7 | Enforce the boundary | `tools/check.ts` fails on a plugin id or plugin name in `packages/web`, and on a plugin view or stylesheet that breaks the layout rules |

Phases 2 to 7 each get their own plan when the one before is done. Those plans must include:

- **Phase 2:** `manifest-schema.ts`, `manifest.ts`, `manifest-checks.ts`, `manifest.spec.ts`, `domain/plugin.ts`,
  `manifest-facts.ts` and its spec, `plugins/tree/manifest.json`, `plugins/README.md`. The schema cannot say "exactly
  one of", so `manifest-checks.ts` does, and checks that `ribbon.left`, `ribbon.page`, `views.in`, `empty.view` and
  `quickActions.container` name existing ids and that queries and commands are offered. The shell draws view
  containers with their sections, section state and empty content. `use-work.ts` changes to `read-tree` without an address (the
  same `viewTree`), and `read-view` leaves `live-changes.ts`. `view-updated` stays. Raise `FORGE_VERSION`: an installed
  plugin that uses `views` is refused and must be rebuilt. Home and Work stay hard-coded.
- **Phase 3:** a view build step in the plugin builder (a plugin may have no `main.ts`), views under
  `plugins/<id>/page/src` with their own `tsconfig.json`, a root `tsconfig.json` exclude and a `check.ts` step each,
  `exports` for `@imhalawa/forge-web/ui` (and the line in `plugins/README.md` that forbids the import), the serving
  route, a folder accessor on `PluginHost`, the add dialog saying the plugin runs code in the page. Monaco's worker,
  font and licences move to `review`; the worker URL comes from `import.meta.url`. `plugins/review` is new: from `plugins/git` move the commands `approve-review`,
  `ask-agent-review`, `change-review-comment`, `reply-review-comment`, `send-review`, `suggest-review-comment`, the
  `read-review` query, the `review-*` events, `store/{approvals,attached-sessions,comments,reviewers,threads}.ts` and
  `domain/{approval,comment,comment-anchor,review-prompt,review-request,thread}.ts`. Stored reviews, threads and
  approvals are copied from the `git` data folder on first start, with a test, and none is lost. Review names to remove:
  `open-page.tsx`, `plugin-needs.ts`, `use-actions.ts`, `action-buttons.tsx`, `workbench.tsx`, `place.ts`,
  `open-pages.ts`, `history.ts`, and the review rules in `workbench.css` and `review.css`.
  `review` must change to comply: the file list is its left pane view, with no column or divider in the page; the
  review head becomes the page's header, drawn by the shell, with `Shell` extended for its disabled state, counts and
  progress; its stylesheet uses tokens and `review` class names only.
- **Phase 4:** `home` must comply: its grid stays inside the centre, widget frames and header buttons come from
  `@imhalawa/forge-web/ui`, and widening a widget is a header button, never a divider of its own.
- **Phase 5:** `tree` must comply: the Tasks list is a section of its view container, the task page draws no side
  column, toolbar or resizer of its own, and its header actions are the shell's.
- **Phase 6:** `claude` must comply: chat is a right pane container whose session choice and buttons sit in the
  section header, Agents and Steps are bottom panel views, and the overlay and round chat button stay the shell's.
- **Phase 7:** the layout rules of Global Constraints. Match quoted query, command and event names and `'<id>:` addresses read from the manifests, not bare
  ids (`git`, `tree` and `tests` are ordinary words). The allowed list is Forge's own events and `read-tree`,
  `read-tree-node`, which the shell's row pages ask.

## Phase 0 tasks

### Task 0.1: `bun run check` passes

**Files:** Modify the files `bun run check` names. On 2026-12-29: `chat-pane.tsx`, `markdown.tsx`, `editor-setup.ts`,
`file-groups.ts`, `use-review-scroll.ts`, `use-diff-editor.ts`, `plugins/web/test/work-item.spec.ts`,
`plugins/delivery/src/queries/read-tree-rows.ts`, `plugins/tree/src/adapters/node-reader.ts` (comments and long
lines), and `tsconfig.json` or `plugins/web/test/markdown.spec.ts` (the root type check reads `.tsx` without `--jsx`).

- [ ] **Step 1:** Run `bun run check`; fix each finding without changing behaviour.
- [ ] **Step 2:** `bun run check` passes. Commit.

### Task 0.2: The centre keeps 480px

**Files:** Modify `plugins/web/page/src/domain/pane-width.ts`, `hooks/use-pane.ts`, `pages/workbench.tsx` (drop the
`45vw` and `28vw` caps), `pages/review-page.tsx`, `plugins/web/test/pane-width.spec.ts`.

**Interfaces:** Produces `paneWidth(wanted: number, windowWidth: number, taken: number): number` and
`widestPane(windowWidth: number, taken: number): number`, where `taken` is the width of the other islands, ribbon and
gaps.

- [ ] **Step 1: Failing test:** `expect(paneWidth(900, 1100, 362)).toBe(258)` and
  `expect(paneWidth(900, 800, 362)).toBe(200)`.
- [ ] **Step 2:** `bun test plugins/web` fails on the first.
- [ ] **Step 3:** Implement; pass each pane the others' widths.
- [ ] **Step 4:** Tests pass; at 1100px and 1440px drag both panes to the end and measure the centre. Commit.

## Phase 1 tasks

The core is headless: its API on the local socket is for every tool, and the web is one user of it, with no private
path. The page server is a process of its own, so a fault in it never stops the core or what agents call.

### Task 1.1: Any client can follow events

**Files:** Modify `packages/core/src/server.ts`, `subscriptions.ts`, `core.ts`, `packages/sdk/src/client.ts`. Create
`packages/core/test/follow.spec.ts`.

**Interfaces:** Produces
- `Core.follow(names: string[], listener: (event: CoreEvent) => void): () => void`: events from now on; no mark is
  kept; the returned function stops it.
- `GET /events?names=a,b&client=x` on the socket, `text/event-stream`, one event per `data:` line.
- `followEvents(client, names, listener, socket?): () => void` in `@imhalawa/forge-sdk/client`; it throws
  `unavailable` through `onEnd?: (problem) => void` when the core goes away.

- [ ] **Step 1: Failing tests:** an event published after `follow` reaches the listener once; one published before
  does not; a name not asked for does not; after stopping, nothing arrives; a plugin's subscription and its mark are
  unchanged.
- [ ] **Step 2:** `bun test packages/core` fails on them. Implement. Tests pass. Commit: `Let any client follow events`.

### Task 1.2: Move the web into `packages/web` and delete the plugin

One commit: no point between the move and the deletion leaves a working, single way.

**Files:**
- Move: `git mv plugins/web packages/web` as a whole (two packages named `@imhalawa/forge-web` break `bun install`),
  then `bun install`; commit `bun.lock`.
- Delete from `packages/web`: `src/jobs`, `src/listeners`, `src/queries`, `src/settings.ts`,
  `src/adapters/open-server.ts`, `manifest.json`, `settings.schema.json`, `tsconfig.json` (replaced by one without
  plugin settings).
- Create: `packages/web/src/main.ts`, `packages/web/src/adapters/told-events.ts` (the list from
  `listeners/any-change.ts`, unchanged), `packages/core/src/web-process.ts`,
  `packages/core/test/web-process.spec.ts`.
- Modify:

| File | Change |
|---|---|
| `packages/web/package.json` | drop the `forge-build-plugin` script and builder dependency |
| `packages/core/src/core.ts` | member `web?: WebProcess` |
| `packages/core/src/core-methods.ts` | `web.link` for clients; `unavailable` until the web process has said its link; `settings.get` and `settings.save` answer for `core` |
| `packages/core/src/core-settings.ts` | `web: { port }`, default 4823 |
| `packages/core/src/main.ts` | second argument is the web folder, no web without it; start the process; stop it before `core.stop()` |
| `packages/core/src/plugins/manifest-checks.ts` | refuse the plugin ids `web` and `core` (`data/web` holds the access key) |
| `packages/web/page/src/pages/plugins-page.tsx` | a "Forge" card with the Port field, so the setting keeps its screen |
| `tools/build-plugins.ts` | build `packages/web/src/main.ts` into `dist/web/main.js` and the page into `dist/web/page`; `clearBuild` clears `dist/web` |
| `tools/start-forge.ts` | stop with "An older Forge is running. Run bun run stop." when `plugins.list` answers and `web.link` does not, before clearing `dist`; pass the web folder; wait for `web.link`, then `.call('web.link', {})` |
| `plugins/claude-mod/src/pane/node-actions.ts` | `callCore($, 'web.link', input)` |
| `plugins/claude-mod/manifest.json` | remove `read-web-link` from `asks` |
| `tools/check.ts`, `tsconfig.json` | page path `packages/web/page` |
| `tools/plugin-layout.ts`, `packages/core/test/plugin-layout.spec.ts` | layer rules cover `packages/web/page/src` and `packages/web/src` |
| `test/whole-forge.spec.ts`, `test/running-forge.ts` | build the web, pass its folder, ask `web.link` |
| `README.md`, `plugins/README.md`, `GLOSSARY-MAP.md` | web is a package, not a plugin |

**Interfaces:**
- Uses `startServer({ port, dataFolder, pageFolder, call })` as it is today.
- `packages/web/src/main.ts`: `bun main.js <port> <dataFolder>`; the page folder is `page` beside it. `call` is
  `connectClient('web').call`; `followEvents('web', TOLD_EVENTS, ({ name, address }) => server.tell(name, address))`.
  It prints `server.link()` as its first line and exits when its stdin closes or `onEnd` runs, so it never outlives
  the core. `dataFolder` is `~/.forge/data/web`, so the key stays.
- `class WebProcess { constructor(options: { folder: string; port: number; dataFolder: string; logPath: string });
  start(): void; stop(): Promise<void>; link(about?: string): string | undefined }`. Restarts on exit with the waits and
  limit of `plugin-process.ts` (export and share them). A hung server is not detected; `bun run stop` covers it.
- Produces: core method `web.link`, input `{ about?: string }`, output `{ url: string }`. It replaces
  `read-web-link`. A busy port still falls back to a free one. `packages/core` does not depend on `packages/web`.
- Port: when `core.json` has no `web`, copy `port` from `~/.forge/config/plugins/web.json` once into
  `{ "web": { "port": 4823 } }`.

- [ ] **Step 1: Move**, `bun install`, `bun test packages/web` passes unchanged.
- [ ] **Step 2: Add to `packages/web/test/server.spec.ts`** (passes at once; it guards the key), using
  `mkdtempSync`, `tmpdir`, `join`:
  ```ts
  test('keeps the key of an existing data folder', () => {
    const dataFolder = mkdtempSync(join(tmpdir(), 'web-data-'))
    const options = { port: 0, dataFolder, pageFolder: dataFolder, call: async () => undefined }
    const first = startServer(options)
    first.stop()
    const second = startServer(options)
    expect(second.key).toBe(first.key)
    second.stop()
  })
  ```
- [ ] **Step 3: Failing tests** in `web-process.spec.ts`, with a stand-in `main.js` in a temp folder that prints a
  link: `web.link` answers it; with `{ about: 'work:acme-1' }` it ends with `&about=work%3Aacme-1`; after the stand-in
  exits it is started again; `stop()` leaves no process; the port is copied from an old `plugins/web.json`; a built-in
  record whose folder is gone is dropped (`forgetMissing` already does it).
- [ ] **Step 4:** Run them: they fail. Make the edits above.
- [ ] **Step 5:** `bun run check` passes. `git grep -nE "read-web-link|plugins/web(/|\b[^.])" -- ':!docs'` finds nothing.
- [ ] **Step 6:** `bun run stop && bun run build-claude && bun run start`. Same key and port as before; open Home, a
  task, a review and News; change the port and restart; send a chat message and see it arrive live. Kill the web
  process: the page comes back and the core still answers `plugins.list` meanwhile. Stop Forge: no web process is left.
- [ ] **Step 7:** Commit: `Make the web page a core part with its own process`.
