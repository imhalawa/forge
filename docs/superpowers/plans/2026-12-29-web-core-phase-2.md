# Web as Core, Phase 2: `contributes` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything a plugin adds to the page, except Home, Work, review and chat, is declared in its manifest under
`contributes`, checked when it is added, and drawn by the shell.

**Architecture:** One type, `Contributes`, lives in the SDK and is read by the core and the page. The core checks it in
`readPlugin`. The page turns the running plugins into one `Contributions` value (pure functions in `domain/`) and draws
it in the shell's regions. Every contributed query is asked at `<plugin>:<id>`, so it reaches its own plugin.

**Tech Stack:** Bun, TypeScript, React 19, Fluent UI, Redux Toolkit.

**Spec:** `docs/superpowers/plans/2026-12-29-web-core-workbench.md`, "Design". Read "Gaps in the design" below first.

**Start when:** Phase 1 is committed (`packages/web` exists, `plugins/web` is gone) and `git status` shows no
uncommitted work of others in `packages/` or `plugins/`. If the review backend has already moved to `plugins/review`
(the Phase 3 plan assumes it has), then wherever a task names a review command, query or event under `plugins/git`,
change it in `plugins/review`, `announce` for `review-sent` and `review-approved` included.

## Global Constraints
- Every current behaviour stays, except the changes listed under "Gaps in the design".
- Forge is unreleased: no migrations, no compatibility shims. What is replaced is deleted in the same commit.
- `packages/core` names no vendor. `packages/web` gains no plugin id and no new plugin query name.
- By the end of this phase the shell draws every key the manifest accepts. A later phase's key is refused.
- Design tokens only; text 13px+ at 4.5:1; controls named and 24px+; 8px between elements; no motion; status never by
  colour alone; nothing hover-only.
- No comments in TypeScript, lines up to 120, files up to 200 lines. `workbench.tsx` is near the limit: each task that
  touches it moves what it adds into the files it names.
- Made-up sample names (`acme-api`, `Widget`). One commit per task, straight to `main`, own files only, no attribution.
- After a task that changes UI: `bun run stop && bun run build-claude && bun run start`, then look at a screenshot of
  the change and measure it in the page.
- `bun run check` expects, exit 0: `pass  Types`, `pass  Style`, `pass  Tests`, `pass  Page types`,
  `pass  Claude parts`.

## Gaps in the design, and what this plan does

| # | Gap | This plan |
|---|---|---|
| 1 | `announce: string[]` says toast, Activity and News for each; today Activity has nine events, toasts four, News two | `announce` names the told events; `data.show` says where, default Activity |
| 2 | A row action is `{ label, command }` or `{ label, open }`; `confirm`, `input`, `address`, `icon` are in use | Those stay as optional fields |
| 3 | `tree` and `claude` `needsYou` feed Phase 4's Home, but their task and agent logic moves in Phases 5 and 6 | Phase 2 builds `needsYou` and adds its rows to the shell's own list; `tree` and `claude` declare none yet. Phase 4 must |
| 4 | "`empty.view`, `views.in`, `quickActions.container` name existing ids" cannot be checked for another plugin's id | A bare id is the plugin's own and is checked; `plugin:id` is another's, form checked only, ignored while absent |
| 5 | A `Run` command is asked with the active address, and the core routes by that address's owner | The command must export `answersFor`, else the call says nobody answers |
| 6 | Which address a section's rows are about is not said | Asked at `<plugin>:<view>` with `input: { address: <active address> }` |
| 7 | `newWork` "opens the address it returns"; "Create a ticket" shows a link and stays | An answer with `url` keeps "Done. Open it"; else the address is opened |
| 8 | `newWork` draws from the input schema, which cannot say "long text" and would show `type` | New schema word `format: 'multiline'`; only properties with a `title` are drawn |
| 9 | A ribbon item with `left` and no `page` has no address | A button that shows its container, `aria-pressed` while shown; under a review or Plugins dock it also goes to Home |
| 10 | Panes overlay under 1100px, yet the left toggle is absent there, so left containers are unreachable | The left toggle opens the left pane over the page, as the chat does |
| 11 | `route`, `opens`, `accepts`, `hides`, `tabbed`, `shortcuts` are in no phase's list; `shortcuts.keys` has no format | Not accepted in Phase 2. `route`, `opens`, `accepts`, `hides`, `tabbed` belong to Phase 3 |
| 12 | Stylesheet checks are "enforced on add" but no phase lists them | They arrive with `module`/`style` in Phase 3; `widgets` in Phase 4 |

## Shipped plugins: what each changes to comply

No shipped plugin draws UI of its own, so none has a sidebar, toolbar, resizer or stylesheet to remove. Their UI that
is hard-coded in the page today and belongs to this phase moves to their manifest.

| Plugin | Change | Task |
|---|---|---|
| `tree` | drop `views` and `read-view`; row actions | 3, 1 |
| `claude` | row actions; `newWork` for `start-session`; `announce` `session-updated` | 1, 9, 12 |
| `jira` | `newWork` for `create-ticket`; `announce` `ticket-updated` | 9, 12 |
| `delivery` | row actions; `announce` `question-asked` | 1, 12 |
| `git` | row actions; `announce` `review-sent`, `review-approved` | 1, 12 |
| `github` | `announce` `change-updated` | 12 |
| `teamcity` | row actions; `announce` `deploy-updated`, `notice-raised` | 1, 12 |
| `tests` | `announce` `tests-finished` | 12 |
| `claude-mod` | reads the new row action shape | 1 |
| `datadog`, `rules` | no change | |

## Review Focus
1. A plugin switched off or updated takes its ribbon item, sections, actions, status, needs and toasts with it.
2. A rows, badge or status answer of the wrong shape shows a message in its own region only.
3. Kept state that names a gone section, container or tab never leaves a region empty or broken.
4. Two plugins with the same view id or query name do not collide.

---

### Task 1: Row actions run a command or open an address

**Files:**
- Create: `packages/sdk/src/row-action.ts` (export `./row-action` in `packages/sdk/package.json`)
- Modify: `plugins/tree/src/domain/tree-shapes.ts`, `plugins/claude/src/queries/read-tree-node.ts`,
  `plugins/delivery/src/queries/read-tree-rows.ts`, `plugins/git/src/queries/read-tree-node.ts`,
  `plugins/teamcity/src/queries/read-tree-node.ts`
- Modify: `plugins/claude-mod/src/domain/tree-rows.ts`, `src/pane/node-actions.ts`
- Modify in `packages/web/page/src`: `domain/{tree-node,drawable-rows,asking-agents,plugin-needs}.ts`,
  `hooks/use-actions.ts`, `molecules/action-buttons.tsx`; create `hooks/use-open-address.ts`
- Test: `plugins/delivery/test/{answer,rows}.spec.ts`, `plugins/claude-mod/test/tree.spec.ts`,
  `packages/web/test/work-item.spec.ts`

**Interfaces:**
```ts
export type RowAction =
  | { label: string; command: string; icon?: string; address?: string; input?: unknown; confirm?: string }
  | { label: string; open: string; icon?: string }
export const rowAction: Shape<RowAction>
```
- `useOpenAddress(talk?: (address: string) => void): (address: string) => void`: asks `read-session` at the address;
  an answer and a `talk` give `talk(address)`, anything else `location.hash = '#/open/<encoded>'`.
- `reviewActionOf(node, address, reviewer)` answers `{ label: 'Review', icon: 'review', open: address }`, and nothing
  when an action of the node already opens a reviewer address.
- `withAskingAgents` gives `{ label: 'Answer', open: address }`.

- [ ] **Step 1: Failing tests.**
  `rows.spec.ts`: `expect(row?.actions).toMatchObject([{ label: 'Review', open: `git:${folder}` }])`.
  `answer.spec.ts`: `[{ label: 'Merge', command: 'answer-question', address: 'delivery:ACME-1' }]`.
  `work-item.spec.ts`: `expect(need?.item.node.actions).toEqual([{ label: 'Answer', open: 'claude:one' }])`.
  In `packages/web/test/page-rules.spec.ts`: `drawingProblem` of a root whose action is `{ label: 'Go' }` is a string,
  and of `{ label: 'Go', open: 'acme:1' }` is `undefined`.
- [ ] **Step 2:** `bun test plugins/delivery packages/web` fails on them.
- [ ] **Step 3:** Implement. `claude-mod` runs `command` actions as today and passes an `open` action to
  `openWeb($, action.open)`. Delete `REVIEW_QUERY` handling from `use-actions.ts` and `action-buttons.tsx`.
- [ ] **Step 4:** `bun run check` passes. `git grep -nE "request: (text|REVIEW_QUERY|'[a-z]+-)" -- plugins packages`
  finds nothing. In the page: Review opens the review, Answer opens the chat, Stop still asks first.
- [ ] **Step 5:** Commit: `Let a row action run a command or open an address`.

### Task 2: `contributes` is declared, checked and listed

**Files:**
- Create: `packages/sdk/src/contributes.ts` (export `./contributes`),
  `packages/core/src/plugins/{contributes-schema,contributes-checks}.ts`,
  `packages/core/test/contributes.spec.ts`
- Modify: `packages/core/src/plugins/{manifest,manifest-schema,manifest-checks}.ts`,
  `packages/core/test/manifest.spec.ts`, `packages/web/page/src/domain/{plugin,manifest-facts}.ts`,
  `packages/web/page/src/molecules/plugin-facts.tsx`, `packages/web/test/manifest-facts.spec.ts`

**Interfaces:** `Manifest.contributes?: Contributes` in core and page.
```ts
export type Run = { command: string } | { address: string }
export type Titled = Run & { title: string }
export type Iconed = Run & { title: string; icon: string }
export type View = {
  id: string; title: string; icon: string; rows: string
  in?: string; where?: 'bottom' | 'page'; pages?: string[]
  actions?: Iconed[]; menu?: Titled[]; order?: number
}
export type Contributes = {
  ribbon?: { id: string; title: string; icon: string; left?: string; page?: string; badge?: string; order?: number }[]
  containers?: { id: string; title: string; icon: string; where: 'left' | 'right'; order?: number }[]
  views?: View[]
  empty?: { view: string; text?: string; actions?: (Titled & { as: 'link' | 'button' })[] }[]
  quickActions?: (Iconed & { container: string })[]
  topActions?: Iconed[]
  status?: { id: string; query: string; view?: string }[]
  newWork?: { command: string; title: string; hint: string; yes: string }[]
  needsYou?: string
  search?: string
  announce?: string[]
}
```
- `contributionProblems(plugin: PluginPackage): string[]`, added to `problemsOfPlugin`.
- `addsOf(contributes?): { label: string; names: string[] }[]` in `manifest-facts.ts`, labels `Ribbon`, `Panes`,
  `Sections and pages`, `Actions`, `Status bar`, `New work`, `Also` (`Needs you`, `Search`, `Announcements`).

Checks, with the message each gives (all start `<plugin id> `):

| Rule | Message holds |
|---|---|
| a view has exactly one of `in`, `where` | `view list needs "in" or "where", not both` |
| ids are unique within ribbon, containers, views, status | `has two views named list` |
| bare `ribbon.left`, `views.in`, `quickActions.container` name an own container; `left` one that is `left` | `names no container side` |
| bare `ribbon.page` names an own view with `where: 'page'` | `names no page list` |
| bare `empty.view` names an own view with `in`; bare `status.view` an own view | `names no section list` |
| a ribbon item has `left` or `page` | `ribbon item notes needs "left" or "page"` |
| `rows`, `badge`, `status.query`, `needsYou`, `search` are in `offers` and are queries | `does not offer the query list-notes` |
| every `command` of a `Run` and of `newWork` is in `offers` and is a command | `does not offer the command add-note` |
| `announce` names are in `sends` | `does not send note-added` |
| `newWork`: each required input field has a `title` and is a string | `needs a title for name of add-note` |
| `pages` holds `home`, `work`, `review`, `plugins`, `notices`, `open` or a view id | `names no page nowhere` |

Schema rules: ids match `^[a-z][a-z0-9-]*$`; references `^([a-z][a-z0-9-]*:)?[a-z][a-z0-9-]*$`;
`additionalProperties: false` everywhere. `Run` is two `anyOf` choices.

- [ ] **Step 1: Failing tests** in `contributes.spec.ts`, with `makePlugin` and `readPlugin` as `manifest.spec.ts`
  does: one `test.each` row per table line above, asserting `toThrow(<message>)`; `widgets`, `shortcuts`,
  `views[0].module` and `views[0].opens` throw `is not a field forge knows` (or `matches none`); a valid manifest with
  one of every key, one `in: 'other:main'` among them, is read and `manifest.contributes` equals what was written.
  In `manifest-facts.spec.ts`: `addsOf({ ribbon: [{ id: 'notes', title: 'Notes', icon: 'story', page: 'all' }] })`
  equals `[{ label: 'Ribbon', names: ['Notes'] }]`, and `addsOf(undefined)` equals `[]`.
- [ ] **Step 2:** `bun test packages/core packages/web` fails on them. Implement. `PluginFacts` shows the `addsOf`
  list under "Adds". Top-level `views` stays until Task 3.
- [ ] **Step 3:** Tests pass, `bun run check` passes. Commit: `Let a plugin declare what it adds to the page`.

### Task 3: Ribbon items and rows pages; `views` and `read-view` go

**Files:**
- Create in `packages/web/page/src`: `domain/contributions.ts`, `hooks/use-contributions.ts`,
  `hooks/use-rows.ts`, `pages/rows-page.tsx`, `hooks/use-chat-choice.ts` (the picked, builders, session and chat
  lines moved out of `workbench.tsx`, unchanged)
- Create: `packages/web/test/contributions.spec.ts`, and the sample plugin used for every later check,
  `packages/core/test/sample-plugin/` (`manifest.json` id `notes`, `src/queries/list-notes.ts` answering
  `{ roots: [{ address: 'notes:1', node: { label: 'Widget' } }] }`, `src/queries/count-notes.ts`,
  `src/commands/add-note.ts` with `answersFor = ['all']`), plus `packages/core/test/sample-plugin.spec.ts`
- Modify: `organisms/places-bar.tsx`, `pages/{workbench,place-content,outline-page,home-page}.tsx`,
  `hooks/use-work.ts`, `domain/{live-changes,manifest-facts,place,plugin}.ts`,
  `core-client/{core-api,store}.ts`, `hooks/use-asked.ts`
- Delete: `pages/view-page.tsx`, `plugins/tree/src/queries/read-view.ts`
- Modify: `plugins/tree/manifest.json`, `packages/core/src/plugins/{manifest,manifest-schema,manifest-checks}.ts`,
  `packages/core/test/manifest.spec.ts`, `packages/web/test/{manifest-facts,live-changes}.spec.ts`

**Interfaces:**
```ts
export type Added<Item> = Item & { plugin: string; pluginName: string; key: string }
export type Contributions = {
  ribbon: Added<RibbonItem>[]; containers: Added<Container>[]; views: Added<View>[]; empty: Added<Empty>[]
  quickActions: Added<QuickAction>[]; topActions: Added<Iconed>[]; status: Added<Status>[]
  newWork: Added<NewWorkEntry>[]; needsYou: Added<{ query: string }>[]; search: Added<{ query: string }>[]
  announce: string[]
}
export const contributionsOf: (plugins: PluginOverview[]) => Contributions
export const activeAddressOf: (route: Route, place: Place) => string | undefined
export const useRows: (view: Added<View>, address?: string) => { roots?: DrawnNode[]; problem?: Failure }
```
- Running plugins only. `key` is `<plugin>:<id>`; every reference in the result is qualified. Every list is ordered by
  `order` (missing is last), then plugin name, then place in the manifest.
- `activeAddressOf`: work gives `part.address ?? task.address`, review `route.name`, view `route.item`, else nothing.
- `Question` gains `isAlwaysStale?: boolean`, set for every contributed query; `isStale` honours it and drops
  `BUILT_FROM_MANY`.
- `useWork` asks `read-tree` with no address when a running plugin offers `read-tree` (`hasTree`, replacing
  `hasView`). `HOME_VIEW`, `homeFirst`, `viewTabs`, `ViewTab` and `checkViews` are deleted.
- `#/view/<plugin:view>[/<address>]` draws the view with `where: 'page'` through the tree list of `outline-page.tsx`,
  and keeps "No plugin shows this page".

- [ ] **Step 1: Failing tests.** `contributions.spec.ts`:
  ```ts
  const running = (id: string, contributes: Contributes, state = 'running') =>
    ({ id, name: id, state, manifest: { contributes } }) as unknown as PluginOverview
  const page = (id: string, order?: number) => ({ ribbon: [{ id, title: id, icon: 'story', page: 'all', order }] })
  const plugins = [running('beta', page('b')), running('acme', page('a')), running('late', page('c', 1)),
    running('gone', page('d'), 'stopped')]
  expect(contributionsOf(plugins).ribbon.map(({ key }) => key)).toEqual(['late:c', 'acme:a', 'beta:b'])
  expect(contributionsOf(plugins).ribbon[0]?.page).toBe('late:all')
  ```
  `live-changes.spec.ts`: `isStale` of `{ name: 'read-item', address: 'acme:2' }` is `true` when marked always stale,
  and the `read-view` line goes. `sample-plugin.spec.ts`: `describePlugin` of the sample has no problems and
  `problemsOfPlugin` answers `[]`.
- [ ] **Step 2:** `bun test packages/core packages/web` fails on them. Implement; the ribbon is Home, Work, plugin items, Plugins.
  A badge asks `ribbon.badge` at the item's key, answer `{ amount, text? }`; `amount > 0` draws the number and the
  item's name becomes `<title>, <text or amount>`.
- [ ] **Step 3:** `bun run check` passes.
  `git grep -nE "read-view|viewTabs|HOME_VIEW|manifest\.views" -- packages plugins` finds nothing.
- [ ] **Step 4:** Build the sample and add its zip on the Plugins page:
  `bun -e "await (await import('./packages/plugin-builder/src/build-plugin')).buildPlugin('packages/core/test/sample-plugin','dist/sample/notes')" && (cd dist/sample/notes && zip -qr ../notes.zip .)`.
  The ribbon shows Notes with its badge; its page lists Widget; switching Notes off removes both. Work still lists the
  tasks.
- [ ] **Step 5:** Commit: `Draw ribbon items and rows pages from manifests`.

### Task 4: View containers with stacked sections in the left pane

**Files:**
- Create: `domain/left-pane.ts`, `organisms/view-container.tsx`, `organisms/view-section.tsx`,
  `pages/side-panes.tsx` (the left pane and, from Task 7, the right pane), `side-pane.css` (import in `app.tsx`)
- Modify: `organisms/{left-pane,places-bar}.tsx`, `molecules/layout-toggles.tsx`, `pages/workbench.tsx`
- Test: `packages/web/test/left-pane.spec.ts`

**Interfaces:**
```ts
export const TASKS = 'tasks'
export const containerAfter: (current: string, last: string, ribbon: Added<RibbonItem>[]) => string
export const shownContainer: (kept: string, containers: Added<Container>[]) => string
export const sectionsIn: (container: string, views: Added<View>[]) => Added<View>[]
```
- The pane draws `shownContainer(kept)`; `kept` is `ribbon-container`, and two events change it. A change of page sets
  `containerAfter(current, kept, ribbon)`: Work gives `TASKS`, the page of an item with `left` gives that container,
  any other page (Home too) keeps the last. Pressing an item with `left` and no `page` sets its container.
- The review and Plugins docks are drawn over the kept container, as today. A press of a page-less item while a dock
  is shown also goes to `#/home`, so its container is seen.
- `shownContainer` of a container that is gone is `TASKS`. The toggle and divider take the container title.
- A container is `header h2 title` and its sections; a section has a header button (`aria-expanded`), and a body with
  the rows drawn as `WorkRow`, a "Reading" line, or its `ProblemNotice`.

- [ ] **Step 1: Failing tests**, with ribbon items `{ left: 'notes:side', page: 'notes:all' }` and container
  `notes:side`: `containerAfter('notes:all', 'tasks', ribbon)` is `'notes:side'`;
  `containerAfter('work', 'notes:side', ribbon)` is `'tasks'`; `containerAfter('home', 'notes:side', ribbon)` and
  `('notices', 'notes:side', ribbon)` are `'notes:side'`; `shownContainer('notes:side', containers)` is
  `'notes:side'` and `shownContainer('gone:side', containers)` is `'tasks'`. `sectionsIn('notes:side', views)` keeps
  only views whose `in` is it, in order, also one from another plugin.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** Sample gains a ribbon item with `left` and `page`, one with `left` only, a container and two `in`
  sections. Check at 1440px: both sections listed with Widget; Work shows Tasks; pressing the page-less item on Work
  shows Notes; News and Home keep it; pressing it in a review goes to Home with Notes shown. Commit:
  `Stack plugin sections in the left pane`.

### Task 5: Sections resize, hide and move

**Files:**
- Create: `domain/section-state.ts`, `hooks/use-section-state.ts`, `molecules/section-menu.tsx`
- Modify: `organisms/{view-container,view-section}.tsx`, `atoms/pane-divider.tsx` (the minimum is passed in for
  sections, as their header; `edge="top"` keeps `PANE_LOWEST` for the bottom panel), `side-pane.css`
- Test: `packages/web/test/section-state.spec.ts`

**Interfaces:**
```ts
export type SectionState = {
  order: string[]; collapsed: string[]; hidden: string[]; sizes: Record<string, number>
}
export const arranged: (keys: string[], state: SectionState) => { shown: string[]; all: string[] }
export const moved: (all: string[], key: string, to: number) => string[]
export const resized: (heights: number[], at: number, delta: number, header: number) => number[]
```
- Kept per container as `container-<key>` with `useKept`. A key not in `order` goes to the end; unknown keys are
  ignored. `resized` moves the edge between `at` and `at + 1`; neither goes under `header`; the sum stays.
- A divider (`PaneDivider`, edge `top`, label `Height of <title>`) sits between open neighbours; arrows move it;
  double-click drops both kept sizes. The divider is the top edge of the section below it, at index `at + 1`: as
  `PaneDivider` grows that section by `grow` px when dragged up, its `resize` calls `resized(heights, at, -grow, …)`.
- Container "..." menu: a checkbox per section to show it. Section "..." menu: Move up, Move down, Hide, then the
  plugin's `menu` (Task 8). A header moves by drag (`draggable`) and by Alt+ArrowUp and Alt+ArrowDown.

- [ ] **Step 1: Failing tests:**
  `arranged(['a', 'b', 'c'], { order: ['c', 'gone', 'a'], hidden: ['a'], collapsed: [], sizes: {} })` equals
  `{ shown: ['c', 'b'], all: ['c', 'a', 'b'] }`; `moved(['a', 'b', 'c'], 'c', 0)` is `['c', 'a', 'b']`; `to: 9` puts
  it last; `resized([200, 200, 200], 0, 50, 32)` is `[250, 150, 200]`; `resized([200, 200], 0, 500, 32)` is
  `[368, 32]`; `resized([200, 200], 0, -500, 32)` is `[32, 368]`.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** In the page, with keys only and then pointer only: collapse, resize, hide, show and reorder; reload
  keeps all of it. Headers are 24px+ and 8px apart from rows. Commit: `Let sections be sized, hidden and moved`.

### Task 6: A section knows its pages and has empty content

**Files:**
- Create: `domain/empty-content.ts`, `molecules/empty-content.tsx`, `hooks/use-run.ts`
- Modify: `organisms/view-section.tsx`
- Test: `packages/web/test/empty-content.spec.ts`

**Interfaces:**
```ts
export const appliesTo: (view: Added<View>, current: string) => boolean
export const emptyFor: (view: string, empty: Added<Empty>[]) => Added<Empty>[]
export const runAt: (run: Run, address: string | undefined) =>
  { method: 'open'; address: string } | { method: 'command'; name: string; address?: string }
export const useRun: (talk: (address: string) => void) => (run: Run) => Promise<void>
```
- A section shows its empty content when `appliesTo` is false (its rows are then not asked) or the rows are empty.
  With no entries it says "Nothing here yet".
- A `command` is asked with a fresh `commandId` and the active address; its failure shows in the section. An
  `address` goes to `useOpenAddress`.

- [ ] **Step 1: Failing tests:** `appliesTo` is `true` without `pages`, `true` for `pages: ['work']` at `'work'`,
  `false` at `'home'`; `emptyFor('notes:list', entries)` gives the entries of two plugins in plugin order and no
  other view's; `runAt({ command: 'add-note' }, 'acme:1')` equals
  `{ method: 'command', name: 'add-note', address: 'acme:1' }` and `runAt({ address: 'acme:2' }, 'acme:1')` equals
  `{ method: 'open', address: 'acme:2' }`.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** Sample gains a section with `pages: ['work']`, an `empty` text with one link and one button that
  runs `add-note`. On Work with a task open the button works; on Home the empty content shows. Commit:
  `Show a section's empty content`.

### Task 7: Right pane containers and bottom panel views

**Files:**
- Create: `domain/pane-tabs.ts`, `molecules/tab-row.tsx`
- Modify: `pages/{side-panes,workbench}.tsx`, `organisms/{bottom-panel,chat-pane}.tsx`, `hooks/use-pane.ts`
- Test: `packages/web/test/pane-tabs.spec.ts`

**Interfaces:**
```ts
export const chosenTab: (tabs: string[], kept: string | undefined, usual: string) => string
```
- Right pane: tabs `Chat` then each `where: 'right'` container; no tab row when there is none, so today's pane is
  unchanged. Kept as `right-tab`. Opening a chat picks `Chat`. Width, toggle and the under-1100px overlay with its
  close button cover every tab.
- `NO_SESSION_WIDTH` and "no divider without a session" apply to the Chat tab only: `sideSizes` takes
  `hasSession: true` on a plugin tab, and the divider is drawn there with or without a session.
- Bottom panel: `Agents`, `Steps`, `Activity`, then each `where: 'bottom'` view; its body is the rows.
  `bottom-tab` holds a key or one of the three names.

- [ ] **Step 1: Failing tests:** `chosenTab(['Chat', 'notes:side'], 'notes:side', 'Chat')` is `'notes:side'`;
  `'gone:side'` and `undefined` give `'Chat'`.
  `sideSizes` with `hasSession: true` gives `chatWidth` equal to `chatSize.width`, not 220.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** Sample gains a right container and a bottom view. Check at 1440px and 1000px; switching Notes off
  while its tab is chosen falls back. With no agent session, the Notes tab still resizes. Commit: `Add plugin tabs to the right pane and bottom panel`.

### Task 8: Quick, top and section actions, and status items

**Files:**
- Create: `molecules/run-buttons.tsx`, `organisms/status-item.tsx`
- Modify: `organisms/{view-container,view-section,toolbar,status-bar}.tsx`, `molecules/section-menu.tsx`,
  `domain/drawable-rows.ts`, `pages/workbench.tsx`
- Test: `packages/web/test/page-rules.spec.ts`

**Interfaces:** `countProblem(answer: unknown): string | undefined` for `{ amount: number; text?: string }`, used by
badges (Task 3 switches to it) and status items.
- `quickActions` are buttons on top of their container; `actions` are icon buttons in the section header; `menu`
  entries end the section menu; `topActions` sit before the layout toggles. All use `useRun`, icons from `iconOf`,
  the title as the control's name.
- A status item sits at the left of the status bar after the agents button, shows `text ?? amount`, and on press
  reveals `view`: opens its pane, chooses its tab or container, expands the section. Without `view` it is plain text.

- [ ] **Step 1: Failing tests:** `countProblem({ amount: 2, text: '2 notes' })` is `undefined`;
  `countProblem({ amount: 'two' })` and `countProblem(undefined)` are strings.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** Sample declares one of each. Every button runs; the status item reveals its section; all 24px+ and
  named. Commit: `Draw plugin actions and status items`.

### Task 9: New work comes from manifests

**Files:**
- Modify: `packages/sdk/src/json-schema.ts` (`format?: 'multiline'`), `packages/core/src/schema-checks.ts`
  (add `'format'` to `KNOWN_WORDS`), `plugins/claude/src/commands/start-session.ts`,
  `plugins/jira/src/commands/create-ticket.ts`, `plugins/{claude,jira}/manifest.json`
- Modify: `packages/web/page/src/domain/{new-work,settings-fields,find}.ts`,
  `organisms/{new-work-form,setting-field,switcher}.tsx`, `pages/{workbench,home-page}.tsx`,
  `packages/web/test/work-item.spec.ts`
- Create: `packages/web/test/new-work.spec.ts`

**Interfaces:**
- `NewWork = Added<{ command: string; title: string; hint: string; yes: string }> & { icon?: string }`.
- `missingIn(input: Schema, given: Record<string, string>): string[]` answers the titles of empty required fields.
- `formFields(input: Schema | undefined): { fields: Fields; required: string[] }`: the properties with a `title`, in
  their order. The form reads the schema from `call('catalog', { name: command })`, the entry of that plugin.
- `kindOf` answers `'long'` for `format: 'multiline'`; `SettingField` draws it as a `Textarea`.
- `KINDS`, `NewWorkField` and `newWorkFrom` are deleted. The command is asked with no address, as today. An answer
  with `url` shows "Done. Open it"; else `useOpenAddress(talk)` takes the address.

The labels and hints of today's `KINDS` become `title` and `description`, word for word:
`start-session` input `fields({ title, folder, brief })` in that order, `brief` multiline;
`create-ticket` `title`, `project`, `text` (multiline), `parent`; `type` has no title. `newWork` entries take
today's `title`, `hint` and `yes`.

- [ ] **Step 1: Failing tests:** `formFields` of `{ properties: { name: { type: 'string', title: 'Name' },
  type: { type: 'string' } }, required: ['name'] }` gives only `name` and `required: ['name']`;
  `kindOf({ type: 'string', format: 'multiline' })` is `'long'`; `missingIn(input, { title: 'Look', folder: ' ' })`,
  with `input` the `start-session` input shape, equals `['Folder', 'What should it do?']`. In `contributes.spec.ts` a schema with `format` in a command input is accepted.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** In the switcher both entries show with plugin name and icon, the forms have the same fields, order
  and hints as before, a ticket shows the link, a session opens its chat. Commit: `Read new work from manifests`.

### Task 10: The switcher asks plugin searches

**Files:**
- Create: `hooks/use-search.ts`, `organisms/found-rows.tsx`
- Modify: `organisms/switcher.tsx`, `domain/find.ts`, sample plugin (`src/queries/search-notes.ts`)
- Test: `packages/web/test/page-rules.spec.ts`

**Interfaces:** a search query takes `{ text: string }` and answers `{ roots: DrawnNode[] }`, asked at
`<plugin>:search` 300ms after typing stops, only for non-empty text, in mode `Everything`.
`useSearch(searches: Added<{ query: string }>[], text: string): { plugin: string; roots: DrawnNode[] }[]`.
Each plugin's rows are a group titled with its name; a row is a `.choice` that opens its address and closes.

- [ ] **Step 1: Failing test:** `foundIn(answers)` (in `find.ts`) drops an answer `drawingProblem` refuses and one
  with no roots, and keeps the other with its plugin name.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** Typing `Wid` shows Widget under Notes; arrows and Enter reach it. Commit:
  `Search plugins from the switcher`.

### Task 11: Plugins add to "Needs you"

**Files:**
- Create: `hooks/use-needs-you.ts`, `domain/added-needs.ts`
- Modify: `pages/{home-page,workbench}.tsx`, `organisms/status-bar.tsx`, sample plugin (`src/queries/notes-waiting.ts`)
- Test: `packages/web/test/added-needs.spec.ts`

**Interfaces:**
```ts
export type AddedNeed = { address: string; title: string; why?: string; actions?: RowAction[] }
export const addedNeeds: (answers: unknown[], shown: string[]) => AddedNeed[]
export const useNeedsYou: (shown: string[]) => AddedNeed[]
```
- A `needsYou` query answers `{ needs: AddedNeed[] }`, asked at `<plugin>:needs-you`.
- `addedNeeds` drops a malformed answer, and an address already in `shown` (the shell's own needs and asking agents)
  or already added. Home lists them after its own, the first row of the whole list main; Home's count and the status
  bar's "need you" include them.

- [ ] **Step 1: Failing test:**
  `addedNeeds([{ needs: [{ address: 'acme:1', title: 'A' }, { address: 'acme:2', title: 'B' }] },
  { needs: [{ address: 'acme:2', title: 'C' }] }, { needs: 'no' }], ['acme:1']).map(one => one.title)` equals `['B']`.
- [ ] **Step 2:** Fails; implement; `bun run check` passes.
- [ ] **Step 3:** Sample's need shows on Home and raises the status count; its button works; Notes off removes it.
  Commit: `Let plugins add to Needs you`.

### Task 12: Plugins word their own announcements

**Files:**
- Create: `packages/sdk/src/told.ts` (export `./told`)
- Modify: `plugins/claude/src/{events/session-updated,store/sessions}.ts`,
  `plugins/delivery/src/{events/question-asked,store/runs}.ts`,
  `plugins/git/src/{events/review-sent,events/review-approved,commands/send-review,commands/approve-review}.ts`,
  `plugins/github/src/{events/change-updated,store/pull-requests}.ts`,
  `plugins/jira/src/{events/ticket-updated,store/tickets}.ts`,
  `plugins/teamcity/src/{events/deploy-updated,events/notice-raised,domain/deploy,store/deploy-links}.ts`,
  `plugins/tests/src/{events/tests-finished,store/test-results}.ts`, and those seven `manifest.json`
- Modify: `packages/web/src/main.ts`, `packages/web/src/adapters/told-events.ts`,
  `packages/web/page/src/domain/{history,announce,core-event}.ts`, `core-client/feed-slice.ts`,
  `hooks/{use-told,use-history,use-notices}.ts`, `pages/{notices-page,workbench}.tsx`
- Test: `packages/web/test/{announce,store}.spec.ts`, `packages/web/test/told-events.spec.ts`,
  `plugins/claude/test/sessions.spec.ts`, `plugins/tests/test/record.spec.ts`, `plugins/teamcity/test/deploy.spec.ts`

**Interfaces:**
```ts
export type Show = 'activity' | 'toast' | 'news'
export const told = { text, show: list(oneOf('activity', 'toast', 'news')), kind: oneOf('question') }
export const followedNames: (plugins: { state: string; manifest?: { contributes?: Contributes } }[]) => string[]
```
- Each event spreads `told` into its output's optional fields (`check` drops undeclared fields).
- An event without `text` is shown nowhere. `show` defaults to `['activity']`.
- `toldOf(event)` returns `data.text`; `sayings`, `worthTelling`'s name test, `ALWAYS`, `SESSION_STATES`,
  `NOTICE_EVENTS` and the label map in `use-told.ts` are deleted.
- Page history reads `announce` of the running plugins, plus `change-updated` for the chart until Phase 4. The feed
  keeps the names it read with; other names reset it to id 0.
- The web process follows `TOLD_EVENTS` (signals only) and `followedNames(plugins.list)`, and follows again on
  `plugin-updated`.
- News marks `kind: 'question'` "Question for you", `urgent` "Urgent", else "Notice".

| Event | `text` | `show` |
|---|---|---|
| `change-updated` | `#<number> <title> is <state>` | default |
| `deploy-updated` | `Deploy <repository name>, <environment>: <state>` | activity, toast |
| `ticket-updated` | `<key> <title> changed` | default |
| `question-asked` | the question's text, `kind: 'question'` | activity, toast, news |
| `notice-raised` | as today | activity, toast, news |
| `review-sent` | `Your comments on <last two folder parts> were sent` | default |
| `review-approved` | `You approved <last two folder parts>` | default |
| `tests-finished` | `Tests passed in <last two folder parts>: 3 passed, 0 failed` (`failed` when any) | default |
| `session-updated` waiting | `<title, folder name or short id> waits for you` | activity, toast |
| `session-updated` idle | `<title, folder name or short id> is done` | toast |
| `session-updated` other | none | |

- [ ] **Step 1: Failing tests.** `announce.spec.ts`: from events `{ text: 'A', show: ['toast'] }`, `{ text: 'B' }` and
  `{}`, all after `since`, `announcementsOf` gives only `A`, Activity gives only `B`, News gives none.
  `told-events.spec.ts`: `followedNames` of a running plugin with `announce: ['note-added']` contains `'note-added'`
  and every `TOLD_EVENTS` name, once each; a stopped plugin adds none. `store.spec.ts`: a feed read with names
  `['a']` then `['a', 'b']` is empty before the second read. `sessions.spec.ts`: saving `waiting` then `idle` with
  title `Widget` publishes `text` `'Widget waits for you'` with `show: ['activity', 'toast']`, then
  `'Widget is done'` with `show: ['toast']`. `record.spec.ts` and `deploy.spec.ts`: the event's data has the `text`
  of the table.
- [ ] **Step 2:** Fails; implement; `bun run check` passes, `shipped-plugins.spec.ts` included.
- [ ] **Step 3:** In the page: a test run shows in Activity, a notice in toast and News, a waiting agent toasts. Add
  `note-added` with `announce` to the sample: it toasts without a reload of the web process. Events stored before
  this change no longer show. Commit: `Let plugins word their own announcements`.

### Task 13: Words and the whole page

**Files:** Modify `packages/web/GLOSSARY.md`, `plugins/README.md`, `packages/core/test/shipped-plugins.spec.ts`.

- Glossary: **View** is any region a plugin fills (avoid: Extension); add **Section** and **Container**; add
  **Widget** (a Home section another plugin provides); **Page** keeps "Route" under avoid; **Notice** stays.
- README: replace the `views` manifest example and table row and the `read-view` paragraph with `contributes`: every
  key of Task 2, bare against `plugin:id` references, the rows, count, search and needs shapes, row actions, `answersFor`
  for `Run` commands, `told` event fields, `format: 'multiline'`, and that a plugin draws no pane, toolbar or resizer.

- [ ] **Step 1:** Add to `shipped-plugins.spec.ts`: every event a shipped plugin names in `announce` has `text` in its
  output's `properties`; and `sends` minus `announce` holds none of the nine events of Task 12's table.
- [ ] **Step 2:** `bun run check` passes.
  `git grep -nE "read-view|\bviews\b.*title|newWorkFrom|sayings" -- packages plugins` finds no hit but
  `contributes.views`.
- [ ] **Step 3:** Restart Forge. With the sample off: Home, a task, a review, Plugins, News and the switcher look as
  before; toggles and dividers work at 1440px, 1100px and 1000px. With it on: every region shows its part; switch it
  off and nothing of it stays. Remove it, delete `dist/sample`. Commit: `Document what a plugin can add`.
