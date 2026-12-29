# Home Is a Plugin with Draggable Widgets: Implementation Plan (Phase 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `plugins/home` draws `#/home` as widgets that plugins enrol in their manifest. `packages/web` has no Home page.

**Architecture:** A manifest key `widgets`, loaded like module views. `home` is a page view with route `home`. It reads
the widgets and the merged `needsYou` rows through `Shell`. `tree` and `claude` answer `needsYou` on the server, using
the same work rules as the page, which move to the SDK.

**Tech Stack:** Bun, TypeScript, React 19, Fluent UI, Redux Toolkit.

**Spec:** `docs/superpowers/specs/2026-12-29-home-plugin-design.md`, and "Home is a plugin" in
`docs/superpowers/plans/2026-12-29-web-core-workbench.md`. Its "Global Constraints" and "Review Focus" apply.

## Global Constraints
- Every current Home behaviour stays, except what "Changes of behaviour" lists.
- Unreleased: no migrations, no shims. Old code is deleted. Files under `~/.forge` are never deleted.
- Fluent library components only: no raw `button`, `input`, `select`, `textarea` or `table` element.
- Design tokens only; text 13px+; controls named and 24px+; 8px between elements; no motion.
- A plugin stylesheet starts every selector with `.<plugin id>`, with no colour literal and no viewport unit.
- No comments in TypeScript, lines up to 120, files up to 200 lines, no single-letter names. Made-up sample names.
- Commit straight to `main`, own files only, no attribution line. Other sessions edit this checkout.
- No DOM test setup is added: tests cover domain functions, queries, checks and builds; UI steps end with browser
  checks at 1440px, 1000px and 700px wide.

## Starting point
Phase 3 Tasks 1-5 and 8 are built. This plan does not need Tasks 6-7. If Task 7 landed first, the `'review'` branches
named below are already gone: keep the address and `hides` halves of each condition. Do not run Task 2 at the same
time as Tasks 6-7: it moves domain files they import, in this shared checkout.

## Decisions where the design is silent or cannot be met
| Question | Decision |
|---|---|
| `tree` must build "Needs you" rows on the server, and the rules live in the page | Move the pure rules to `packages/sdk/src/work/`; page and `tree` both import them. This departs from the workbench line "stays in `packages/web`" |
| An agent linked to a part shows today "In “part”" and opens that part | `tree` places linked agents, `claude` answers every waiting one. For one address, an answer from another plugin beats the owner's own |
| Rows inside a node share its address | Rows are merged across plugins only; a row has its own `id` |
| Needs you belongs to `home`, so a widget is always enrolled | "No plugin adds a widget" shows when only `home`'s own widgets are there |
| Ribbon entry for Home | No `ribbon` entry: the shell shows Home above Work when a page view has route `home` |
| Active work and Parts hide with the left pane | They render nothing; `home` hides the empty frame |
| First order | `order` on a widget (new field): Needs you 0, Active work 1, Parts 2, merged 3 |
| "A new widget goes to the end" | The order is saved when the user first moves a widget; before that it is the manifest order |
| Work is not a plugin until Phase 5 | "Work off" means nothing offers `read-tree`: then `#/home` opens `#/plugins` |
| `Shell` members the design lacks | `startWork`. `useEvents` answers whole events (`data` is needed). `useNeedsYou` answers `{ rows, isRead, problem }` |
| Buttons of a needs row | `useShellActions`, `ActionButtons` and `Confirm` from `@imhalawa/forge-web/ui`; no `shell.open` yet |

## Changes of behaviour
- The first button of the merged list is the main one, also when it is an agent's "Answer" (design: "first action main").
- With `tree` off, Home no longer says "Switch on Tree": the widgets of `tree` are gone, and `home` may not name it.

---

### Task 1: The manifest enrols widgets

**Files:**
- Modify: `packages/sdk/src/contributes.ts`,
  `packages/core/src/plugins/{contributes-schema,contributes-checks,page-file-checks}.ts`,
  `packages/plugin-builder/src/build-page.ts`, `plugins/README.md`,
  `packages/web/page/src/domain/{contributions,module-views,manifest-facts}.ts`
- Test: `packages/core/test/contributes.spec.ts`, `packages/plugin-builder/test/build-page.spec.ts`,
  `packages/web/test/{contributions,manifest-facts,module-views}.spec.ts` (both `Contributions` fixtures of the
  `keptFor` test get `widgets: []`)

**Interfaces:**
```ts
export type Widget = {
  id: string; title: string; icon: string; size: 1 | 2
  rows?: string; module?: string; style?: string; order?: number
}
type Contributes = { widgets?: Widget[] }
type Contributions = { widgets: Added<Widget & Served>[] }
```
Checks, reusing the view ones: `rows` or `module`, not both; a `rows` query is offered; a `style` does not share a
module's stem; ids are unique across `views` and `widgets` together (titles and loaded modules are keyed by
`plugin:id`). `pageFileProblems` and `pageFilesOf` read `[...views, ...widgets]`. `addsOf` lists `Widgets` and counts a
widget module as "Runs code in this page". `keptFor` keeps a held plugin's widgets as it keeps its containers.

- [ ] **Step 1: Failing tests.** In `contributes.spec.ts` delete the row `['a key of a later phase', { widgets: [] }, …]`
  and add:
```ts
const widget = { id: 'count', title: 'Count', icon: 'story', size: 1, rows: 'list-notes' }
test.each([
  ['a widget with nothing to draw', { widgets: [{ ...widget, rows: undefined }] }, 'needs "rows" or "module"'],
  ['a widget three columns wide', { widgets: [{ ...widget, size: 3 }] }, 'size'],
  ['a widget and a view with one id',
    { widgets: [widget], views: [{ ...view, id: 'count', where: 'page' }] }, 'named count'],
  ['widget rows nobody answers', { widgets: [{ ...widget, rows: 'write-note' }] },
    'does not offer the query write-note'],
])('refuses %s', (_, contributes, reason) => {
  expect(read(contributes)).toThrow(reason)
})
```
  In `contributions.spec.ts`:
```ts
test('widgets come in their order, then by plugin name', () => {
  const widget = (id: string, order?: number) => ({ widgets: [{ id, title: id, icon: 'story', size: 1, order }] })
  const plugins = [running('beta', widget('b') as Contributes), running('acme', widget('a') as Contributes),
    running('late', widget('c', 0) as Contributes)]

  expect(contributionsOf(plugins).widgets.map(({ key }) => key)).toEqual(['late:c', 'acme:a', 'beta:b'])
})
```
  In `manifest-facts.spec.ts`:
```ts
const count = { id: 'count', title: 'Count', icon: 'story', size: 1 as const, module: 'page/count.js' }
expect(addsOf({ widgets: [count] })).toEqual([
  { label: 'Widgets', names: ['Count'] }, { label: 'Also', names: ['Runs code in this page'] },
])
```
  In `build-page.spec.ts`: `expect(pageFilesOf({ widgets: [count] }).modules).toEqual(['page/count.js'])`.
- [ ] **Step 2:** `bun test packages/core packages/plugin-builder packages/web` fails on them. Implement. Passes.
- [ ] **Step 3:** `plugins/README.md`: a `widgets` row in "What a plugin adds to the page" with the fields above.
- [ ] **Step 4:** `bun run check`. Commit: `Let a plugin enrol widgets`.

### Task 2: The work rules move to the SDK

A move with no behaviour change, so the existing tests are its check.

**Files:**
- `git mv` from `packages/web/page/src/domain` to `packages/sdk/src/work`: `tree-node.ts`, `item-name.ts`,
  `work-item.ts`, `session.ts`, `needs.ts`, `asking-agents.ts`.
- `taskHash` moves from `domain/open-pages.ts` to `work/work-item.ts`.
- `CHAT_QUERY` stays in the page: move it into `hooks/use-chat.ts`.
- Every import of these in `packages/web` becomes `@imhalawa/forge-sdk/work/<file>`. Find them with:
```sh
grep -rnE "(domain|\.)/(tree-node|item-name|work-item|session|needs|asking-agents)'|\btaskHash\b" packages/web
```

- [ ] **Step 1:** Move and rewrite. `bun test packages/web` and `bun run check` pass. Commit:
  `Move the work rules where a plugin can use them`.

### Task 3: `tree` and `claude` answer "Needs you"

**Files:**
- Create: `plugins/tree/src/queries/list-tree-needs.ts`, `plugins/claude/src/queries/list-asking-sessions.ts`,
  `plugins/tree/test/needs.spec.ts`, `plugins/claude/test/asking.spec.ts`
- Modify: `plugins/{tree,claude}/manifest.json`, `plugins/README.md`, and in `packages/web/page/src`:
  `domain/added-needs.ts`, `hooks/{use-needs-you,use-contributed}.ts`, `pages/{home-page,workbench}.tsx`,
  `packages/sdk/src/work/needs.ts`
- Test: `packages/web/test/{added-needs,work-item}.spec.ts`

**Interfaces:**
```ts
export type AddedNeed = { id?: string; address: string; title: string; why?: string; href?: string; actions?: NodeAction[] }
export type Answer = { plugin: string; value: unknown }
export const addedNeeds: (answers: Answer[]) => (AddedNeed & { key: string })[]
export const useNeedsYou: (queries: Added<{ query: string }>[]) =>
  { rows: (AddedNeed & { key: string })[]; isRead: boolean; problem?: Failure }
```
- `href` is `{ type: 'string', pattern: '^#/' }`, so a plugin cannot set any other address. `key` is
  `<plugin> <id ?? address>`.
- `isRead`: every query has answered or failed. `problem`: the first failure.
- A row without `href` links to `#/open/<address>`, except when one of its actions opens that same address.
- `waitingOn`, `Waiting`, `needsOfTask`'s use in the page and the `shown` argument go: the status bar count is
  `useNeedsYou(added.needsYou).rows.length`. `needsOfTask` stays in the SDK for `tree`; `needsOfPart` also serves the
  part rows. Home shows the merged rows only.

```ts
const winnersOf = (needs: (AddedNeed & { plugin: string })[]) => {
  const isOwn = (need: { plugin: string; address: string }) => need.address.startsWith(`${need.plugin}:`)
  const winners = new Map<string, string>()
  for (const need of [...needs.filter(one => !isOwn(one)), ...needs.filter(isOwn)]) {
    if (!winners.has(need.address)) winners.set(need.address, need.plugin)
  }
  return needs.filter(need => winners.get(need.address) === need.plugin)
}
```

`plugins/tree/src/queries/list-tree-needs.ts`:
```ts
export const about = 'What in your work waits for you.'
export const output = fields({
  needs: list(fields({ id: text, address: text, title: text }, { why: text, href: text, actions: list(anything) })),
})
export const timeoutSeconds = 20

export default async ({ core, settings }: Asked<Settings>) => {
  const [{ roots }, links] = await Promise.all([
    viewTree(core, settings),
    core.links({ names: [...SESSION_LINKS, ...FOLDER_LINKS] }),
  ])
  const addresses = sessionAddresses(links)
  const nodes = addresses.length > 0 ? await core.requestMany<RowNode>('read-tree-node', addresses) : []
  const tasks = withAskingAgents((roots as DrawnNode[]).map(itemOf), sessionsFrom(nodes, []), links)
  const needs = tasks.flatMap(needsOfTask).map(({ task, part, item, title, why }) => ({
    id: item.id, address: item.address, title, why, href: taskHash(task.address, part.id), actions: item.node.actions,
  }))
  return { needs }
}
```

`plugins/claude/src/queries/list-asking-sessions.ts`:
```ts
export const about = 'The agent sessions that wait for you.'
export const output = fields({
  needs: list(fields({ address: text, title: text, why: text, actions: list(fields({ label: text, open: text })) })),
})

export default async ({ core, settings }: Asked<Settings>) => {
  const stored = await core.list<Session>(SESSIONS)
  const waiting = stored.filter(({ value }) => stateOf(value) === 'waiting')
    .toSorted((one, two) => two.value.since - one.value.since)
  const needs = await Promise.all(waiting.map(async ({ key, value }) => {
    const node = toNode(key, value, await glimpseOf(key, settings.claudeFolder))
    const address = addressOf(key)
    const why = node.note ?? 'The agent waits for you'
    return { address, title: `Answer “${node.label}”`, why, actions: [{ label: 'Answer', open: address }] }
  }))
  return { needs }
}
```
Each manifest gets `"contributes": { "needsYou": "<query name>" }` (`claude` adds the key to what it has).

- [ ] **Step 1: Failing tests.** `added-needs.spec.ts`, replacing the old one:
```ts
test('another plugin\'s row for an address beats the owner\'s own, and one plugin keeps all its rows', () => {
  const own = { plugin: 'agent', value: { needs: [{ address: 'agent:1', title: 'Answer' }] } }
  const tree = { plugin: 'tree', value: { needs: [
    { id: 'a 0', address: 'acme:1', title: 'Build' }, { id: 'a 1', address: 'acme:1', title: 'Ship' },
    { address: 'agent:1', title: 'List widgets', href: '#/work/acme%3A1' },
  ] } }

  expect(addedNeeds([own, tree]).map(one => one.title)).toEqual(['Build', 'Ship', 'List widgets'])
})

test('drops an answer it cannot draw, also one that links outside the page', () => {
  const bad = { plugin: 'acme', value: { needs: [{ address: 'acme:1', title: 'A', href: 'https://example.com' }] } }
  expect(addedNeeds([bad, { plugin: 'beta', value: undefined }])).toEqual([])
})
```
  `plugins/tree/test/needs.spec.ts`:
```ts
const link = (from: string, name: string, to: string) => ({ from, name, to, by: 'test', at: 1 })
const links = [
  link('jira:1', 'work.contains', 'jira:2'), link('jira:1', 'work.contains', 'jira:3'),
  link('jira:3', 'work.built-in', 'git:/work'), link('claude:one', 'agent.works-on', 'git:/work'),
]
const asking = { label: 'List widgets', state: 'waiting', tone: 'attention', note: 'Which one?' }
const core = {
  links: async ({ names }: { names: string[] }) => links.filter(one => names.includes(one.name)),
  requestMany: async (_: string, addresses: string[]) =>
    addresses.map(address => (address === 'claude:one' ? { address, value: asking } : { address })),
  requestEveryone: async () => [],
  list: async () => [],
  commit: async () => ({}),
} as unknown as Core

test('a linked agent that asks shows at its part', async () => {
  const answer = await listNeeds({ core, settings: { under: ['work.contains'], depth: 5 } } as never)

  expect(answer.needs).toEqual([{
    id: 'claude:one', address: 'claude:one', title: 'List widgets', why: 'Which one? In “3”',
    href: '#/work/jira%3A1/jira%3A3', actions: [{ label: 'Answer', open: 'claude:one' }],
  }])
})
```
  `plugins/claude/test/asking.spec.ts`:
```ts
test('answers each waiting session once, newest first, and no other', async () => {
  const { core, documents } = fakeCore()
  const session = (state: string, since: number) =>
    ({ state, since, seenAt: nowInSeconds(), follows: [], title: `Session ${since}` })
  documents.set('sessions one', session('waiting', 1))
  documents.set('sessions two', session('working', 2))
  documents.set('sessions three', session('waiting', 3))

  const { needs } = await listAsking({ core, settings: { claudeFolder: '/nowhere' } } as never)

  expect(needs.map(one => one.title)).toEqual(['Answer “Session 3”', 'Answer “Session 1”'])
  expect(needs[0]).toMatchObject({ address: 'claude:three', why: 'The agent waits for you' })
})
```
  In `work-item.spec.ts` delete "counts an asking agent once…" (the merge test covers it).
- [ ] **Step 2:** `bun test packages/web plugins/tree plugins/claude` fails. Implement. Passes.
- [ ] **Step 3:** `plugins/README.md`: the `needsYou` answer row becomes
  `{ needs: [{ id, address, title, why, href, actions }] }`, `id`, `why`, `href` and `actions` optional.
- [ ] **Step 4:** `bun run check`; `bun run stop && bun run build-claude && bun run start`. With one agent asking on a
  part and one asking alone: Home shows both once, the first opens the part, Answer opens the chat, the status bar says
  "2 need you". Commit: `Let tree and claude say what needs you`.

### Task 4: The new `Shell` members

**Files** (in `packages/web/page/src`):
- Create: `organisms/widget.tsx`, `hooks/use-host.ts`
- Modify: `domain/{shell,shell-stores}.ts`, `hooks/{use-shell,use-actions}.ts`, `ui/exports.ts`, `pages/workbench.tsx`

**Interfaces:**
```ts
export type ShownWidget = { id: string; title: string; icon: string; size: 1 | 2 }
export type Panes = { left: boolean; right: boolean; bottom: boolean }
type Shell = {
  useWidgets: () => ShownWidget[]
  Widget: (props: { id: string }) => ReactNode
  useNeedsYou: () => { rows: (AddedNeed & { key: string })[]; isRead: boolean; problem?: Failure }
  useEvents: (names: string[]) => CoreEvent[]
  usePanes: () => Panes
  startWork: () => void
}
export const host: {
  talk?: (address: string) => void
  startWork?: () => void
  Widget?: (props: { id: string }) => ReactNode
}
export const useShellActions: () => ReturnType<typeof useActions>
```
- `hooks` may not import `organisms`, so `host` (in `domain/shell-stores.ts`) carries the component and callbacks.
  `use-shell.ts` makes one `Widget` outside the hook (`createElement(host.Widget!, props)`), so it keeps its identity.
- `workbench.tsx` imports `Widget` from `organisms/widget.tsx` and passes it to `useHost`, which assigns `host` during
  render, not in an effect: children render before a parent's effects run.
- `organisms/widget.tsx`: finds `useAdded().widgets` by `key` and draws
  `<SectionBody view={widget} current="home" empty={[]} onChat={host.talk!} />`. That gives rows or module, in the
  module's own error boundary. An unknown id draws nothing.
- `useWidgets`: `added.widgets` as `{ id: key, title, icon, size }`, the title replaced by what the widget told with
  `shell.title` (`titles` store, `titleKey(key)`). The `useSyncExternalStore` snapshot is one string, the told titles
  joined, and the list is built in `useMemo`: a snapshot that is a new array loops.
- `useNeedsYou`: `useNeedsYou(useAdded().needsYou)`, the same cached queries as the status bar.
- `useEvents`: selects `state.feed.told` and filters it by name in `useMemo`, not in the selector. It never calls `useHistory`, which would reset everyone's list. Only
  announced names are there.
- `useHost({ talk: answer, startWork: start, Widget, panes })` fills `host` and shares `panes`
  (`{ left: left.isDocked, right: isChatShown, bottom: isBottomOpen }`) in an effect that depends on the three booleans,
  not on the object. `workbench.tsx` is at 199 lines: keep the logic in the hook.
- `useShellActions`: `useActions(refreshAll, host.talk)`, `refreshAll` dispatching `refreshStale('everything')`.
- `ui/exports.ts` adds: `ActionButtons`, `Confirm`, `useShellActions`, `useSessions`, `unreadable`, `Standing`,
  `StandingIcon`, and the types `ShownWidget`, `AddedNeed`, `CoreEvent`.

- [ ] **Step 1:** Implement; there is no pure logic to test here, Task 6 exercises every member. `bun run check` passes.
  Commit: `Give a plugin page the widgets, needs, events and panes`.

### Task 5: A page without an address is not a review

**Files** (in `packages/web/page/src`): `domain/place.ts`, `pages/workbench.tsx`, `hooks/use-left-side.ts`;
test `packages/web/test/page-rules.spec.ts`

**Interfaces:**
```ts
export const isOnAddress = (place: Place) => place.current === 'review' || place.address !== undefined
export const closesBottom = (place: Place) => place.current === 'review' || (place.view?.hides?.includes('bottom') ?? false)
```
`closesBottom` picks the bottom panel state; `isOnAddress` drives layout, `data-review`, the chat pane and
`useLeftSide`'s `isOwnPage`. Today any module page counts as a review.

- [ ] **Step 1: Failing test**
```ts
const home = { current: 'home:home', view: { key: 'home:home' } } as Place
const review = { current: 'acme:all', address: 'acme:1', view: { hides: ['bottom'] } } as unknown as Place
expect([isOnAddress(home), closesBottom(home)]).toEqual([false, false])
expect([isOnAddress(review), closesBottom(review)]).toEqual([true, true])
```
- [ ] **Step 2:** Fail. Implement. Pass. Commit: `Treat only an addressed page as a review`.

### Task 6: `home` draws Home

One commit: no point between the plugins and the deletion leaves a single way.

**Files:**
- Create `plugins/home/`: `manifest.json`, `package.json`, `GLOSSARY.md`, `page/tsconfig.json`,
  `page/src/{home,needs-you}.tsx`, `page/src/styles.css`, `page/src/domain/arrangement.ts`,
  `page/src/molecules/{widget-cell,needs-rows}.tsx`, `test/{arrangement,page-build}.spec.ts`
- Create in `plugins/tree/`: `page/tsconfig.json`, `page/src/{active,parts}.tsx`, `page/src/widgets.css`,
  `page/src/hooks/use-tasks.ts`, `page/src/molecules/{active-rows,standing-chart}.tsx`
- Create in `plugins/github/`: `page/tsconfig.json`, `page/src/merged.tsx`, `page/src/styles.css`,
  `page/src/domain/merged-weeks.ts`, `test/merged-weeks.spec.ts`
- Modify: `plugins/{tree,github}/{manifest,package}.json`; `GLOSSARY-MAP.md`; `packages/web/page/src/ui/exports.ts`
  (add `WidgetFrame`); create `molecules/widget-frame.tsx`; `domain/module-views.ts`, `organisms/places-bar.tsx`,
  `pages/{workbench,place-content}.tsx`, `atoms/node-icon.tsx` (`home: HomeRegular`), `domain/history.ts` (drop
  `Week`, `mergedEachWeek`), `domain/contributions.ts` (`home` leaves `PAGE_WORDS`),
  `packages/core/src/plugins/contributes-checks.ts` (`home` leaves `PAGES`), `plugins/README.md` (`pages` takes `work`,
  `review` and `plugins`; Home is `home:home`)
- Delete from `packages/web/page/src`: `pages/home-page.tsx`, `molecules/{active-rows,needs-rows,bar-charts}.tsx`, the
  `.needs-table`, `.active-table`, `.nothing-active`, `.two-columns` and `.bar-chart` rules of `grids.css`, and the
  `mergedEachWeek` test of `work-item.spec.ts`

**Manifests** (`minForgeVersion` and `offers` come from the build). `plugins/home/manifest.json`:
```json
{
  "id": "home",
  "name": "Home",
  "version": "1.1.0",
  "description": "Shows the widgets of your plugins on one page you arrange.",
  "author": { "name": "Mohamed Halawa", "url": "https://github.com/imhalawa" },
  "icon": "home",
  "uses": { "programs": [], "websites": [] },
  "contributes": {
    "views": [{ "id": "home", "title": "Home", "icon": "home", "where": "page", "route": "home",
      "module": "page/home.js", "style": "page/styles.css" }],
    "widgets": [{ "id": "needs-you", "title": "Needs you", "icon": "home", "size": 2, "order": 0,
      "module": "page/needs-you.js", "style": "page/styles.css" }]
  }
}
```
Added under `contributes` of `tree` and `github`:
```json
{ "widgets": [
  { "id": "active", "title": "Active work", "icon": "task", "size": 2, "order": 1,
    "module": "page/active.js", "style": "page/widgets.css" },
  { "id": "parts", "title": "Parts of the active work", "icon": "task", "size": 1, "order": 2,
    "module": "page/parts.js", "style": "page/widgets.css" }
] }
{ "widgets": [
  { "id": "merged", "title": "Pull requests merged each week", "icon": "github", "size": 1, "order": 3,
    "module": "page/merged.js", "style": "page/styles.css" }
] }
```
Each `package.json` with a `page/` adds to `devDependencies`: `@imhalawa/forge-web` `workspace:*`,
`@fluentui/react-components` `9.75.3`, `@fluentui/react-icons` `2.0.348`, `react` `19.3.1`, `@types/react` `19.3.4`.
`home` also has `@imhalawa/forge-sdk` and the `build`, `test` and `types` scripts the others have. Each
`page/tsconfig.json`:
```json
{
  "extends": "../../../packages/web/page/tsconfig.json",
  "include": ["src", "../../../packages/web/svg.d.ts", "../../../packages/web/page/src/css.d.ts"]
}
```

**The arrangement** (`plugins/home/page/src/domain/arrangement.ts`):
```ts
export const allOf = (kept: string[], ids: string[]): string[] => [...kept, ...ids.filter(id => !kept.includes(id))]

export const placed = (all: string[], id: string, target?: string): string[] => {
  if (!target || target === id || !all.includes(id)) return all
  const isAfter = all.indexOf(id) < all.indexOf(target)
  const rest = all.filter(one => one !== id)
  return rest.toSpliced(rest.indexOf(target) + (isAfter ? 1 : 0), 0, id)
}

export const stepped = (all: string[], shown: string[], id: string, by: -1 | 1): string[] =>
  placed(all, id, shown[shown.indexOf(id) + by])
```

**The page** (`home.tsx`):
- The root is `<main className="home">` with `<h1 className="sr-only">Home</h1>`.
- `order` is `shell.useKept<string[]>('order', [])`, `widths` is `shell.useKept<Record<string, 1 | 2>>('widths', {})`.
- It draws `allOf(order, ids)`, skipping ids with no widget, each as a `WidgetCell` in a `div.home-grid`. The DOM order
  is the visual order.
- When every id starts with `home:`, `Empty` "No plugin adds a widget" with a Fluent `Link` to `#/plugins` follows.

`WidgetCell` is a `div.home-cell` with `data-widget={id}`, `data-wide`, `onDragOver` and `onDrop`, holding
`WidgetFrame` around `<shell.Widget id={id} />`:
- `WidgetFrame({ title, actions, header, children })` is a `section.island` with a `header.section.first`, an `h2`, the
  actions and the body; `header` attributes (`draggable`, `onDragStart`) go on the header element.
- Handle: Fluent `Button appearance="subtle" size="small"`, `ReOrderDotsVerticalRegular`, `aria-label="Move <title>"`,
  `data-handle`. ArrowUp and ArrowLeft step -1, ArrowDown and ArrowRight step 1, with `preventDefault`.
- `shown` is read at the key press: the `[data-widget]` elements whose `offsetParent` is not null.
- After a step a layout effect focuses the moved widget's handle again.
- Widen: Fluent `ToggleButton size="small"`, `checked={width === 2}`, label "Two columns wide", class `home-widen`.

`styles.css`:
```css
.home { height: 100%; overflow: auto; }
.home-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-content: start; align-items: start;
  gap: var(--indent); padding: var(--indent); }
.home-cell { container-type: inline-size; min-width: 0; }
.home-cell[data-wide] { grid-column: 1 / -1; }
.home-cell:has(.module-view:empty) { display: none; }
.home-needs td:first-child { width: 32px; }
.home-needs td:last-child { width: 200px; }
@media (max-width: 1099px) {
  .home-grid { grid-template-columns: minmax(0, 1fr); }
  .home-widen { display: none; }
}
```

**The widgets** (each a default export taking `ViewProps`):
- `needs-you.tsx`: rows from `shell.useNeedsYou()`; `shell.title` says `Needs you (<n>)` once read; `NeedsRows`
  (moved, class `home-needs`) with `StandingIcon`, the link rule of Task 3 and
  `<ActionButtons actions address isMain={index === 0} isBusy press>` from `useShellActions()`; `ProblemNotice` for the
  query and command problems; `Confirm` for `question`; "Nothing waits for you." only when read with no problem.
- `use-tasks.ts`:
```ts
export const useTasks = (shell: Shell) => {
  const { value, problem } = shell.useAsk<{ roots: DrawnNode[] }>('read-tree')
  const { sessions, links } = useSessions()
  const undrawable = value && unreadable(value)
  const roots = value && !undrawable ? value.roots : []
  const tasks = finishedLast(withAskingAgents(roots.map(itemOf), sessions, links))
  return { tasks, isRead: value !== undefined || problem !== undefined, problem: problem ?? undrawable }
}
```
- `active.tsx`: while unread, `null` when `shell.usePanes().left`, else "Reading your work"; once read, `null` when
  `left` and some task is unfinished; else the moved `ActiveRows` (class `tree-active`), or "No work is going on." with `PressButton` "Start new work"
  calling `shell.startWork()`.
- `parts.tsx`: `null` when `usePanes().left`; else the moved `StandingChart` over the parts of unfinished tasks,
  keeping only amounts above 0, or "No parts yet.".
- `merged.tsx`: `mergedEachWeek(shell.useEvents(['change-updated']))` drawn by the moved `WeekChart` (Fluent `List`,
  `ProgressBar`), or "Forge saw no merge in the last 4 weeks.". `mergedEachWeek` and `Week` move to
  `merged-weeks.ts` unchanged, taking `{ name: string; address?: string; data: object; at: number }[]`.
- The chart rule of each plugin is its own prefix, for example
  `.tree-chart li { display: grid; grid-template-columns: 104px minmax(0, 1fr) 32px; gap: 8px; align-items: center; }`
  and the same as `.github-chart li`; `.tree-active` takes the two column widths of `.active-table`.

**The shell:**
```ts
export const homeIn = (views: Added<View & Served>[]) =>
  views.find(view => view.where === 'page' && view.route === 'home' && !view.isGone)

export const fallbackHash = (current: string, isRead: boolean, hasHome: boolean, hasTree: boolean, work: string) => {
  if (current !== 'home' || !isRead) return undefined
  if (hasHome) return '#/home'
  return hasTree ? work : '#/plugins'
}
```
- `viewAt` skips a view that is both gone and route `home`, so a switched-off Home does not show "Reload this page".
- `current === 'home'` now means no view claims the page. The workbench calls
  `location.replace(fallbackHash(…))` in an effect (with `lastWork`; `hasHome` from `homeIn`).
- `place-content.tsx` draws `<Empty title="Opening" />` for `place.current === 'home'`, before the task page branch.
- `PlacesBar` gets `home?: Added<View>`: the Home place is drawn only with it, `isCurrent={current === home.key}`.
- `workbench.tsx` loses `HomePage`, `mergedEachWeek` and the literal `'change-updated'` (`github` announces it). An
  empty list of names is safe: the core answers no events.

- [ ] **Step 1: Failing tests.** `plugins/home/test/arrangement.spec.ts`:
```ts
test('a new widget goes to the end, and one that is off keeps its place', () => {
  expect(allOf(['b', 'a'], ['a', 'b', 'c'])).toEqual(['b', 'a', 'c'])
  expect(stepped(['a', 'off', 'c'], ['a', 'c'], 'c', -1)).toEqual(['c', 'a', 'off'])
})

test('moves one place among those shown, and not past an end', () => {
  expect(stepped(['a', 'b', 'c'], ['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  expect(stepped(['a', 'b'], ['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
  expect(placed(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b'])
})
```
  `plugins/home/test/page-build.spec.ts`:
```ts
test.each([
  ['home', ['home.js', 'needs-you.js', 'styles.css']],
  ['tree', ['active.js', 'parts.js', 'widgets.css']],
  ['github', ['merged.js', 'styles.css']],
])('%s builds its page and is accepted', async (name, files) => {
  const output = mkdtempSync(join(tmpdir(), 'widgets-'))
  await buildPlugin(join(import.meta.dir, '..', '..', name), output)

  expect(files.filter(file => !existsSync(join(output, 'page', file)))).toEqual([])
  expect(() => readPlugin(output)).not.toThrow()
})
```
  (imports from `packages/plugin-builder/src/build-plugin` and `packages/core/src/plugins/manifest`).
  `plugins/github/test/merged-weeks.spec.ts` is the deleted `mergedEachWeek` test, moved.
  In `module-views.spec.ts`:
```ts
const home = { ...inspect, key: 'home:home', route: 'home' }
expect(viewAt([home], 'home')?.view).toBe(home)
expect(viewAt([{ ...home, isGone: true }], 'home')).toBeUndefined()
expect(fallbackHash('home', false, false, true, '#/work')).toBeUndefined()
expect(fallbackHash('home', true, false, true, '#/work')).toBe('#/work')
expect(fallbackHash('home', true, false, false, '#/work')).toBe('#/plugins')
expect(fallbackHash('home', true, true, true, '#/work')).toBe('#/home')
expect(fallbackHash('home:home', true, true, true, '#/work')).toBeUndefined()
```
- [ ] **Step 2:** `bun test packages/web plugins/home plugins/github` fails. Implement. `bun install` (commit
  `bun.lock`); `bun run check` passes.
- [ ] **Step 3:** Both print nothing:
```sh
grep -rnE "HomePage|mergedEachWeek|waitingOn|active-table|needs-table" packages/web/page/src
grep -rnE "<(button|input|select|textarea|table)\b" plugins/*/page/src
```
- [ ] **Step 4:** `bun run stop && bun run build-claude && bun run start`, then at 1440px, 1000px and 700px:
  - First visit: Needs you, Active work, Parts and merged in that order, as before; Active work and Parts follow the
    left pane; the bottom panel is as the user left it; no console or CSP error.
  - Drag a widget by its header; move one with Tab and the arrow keys, and check focus stays on its handle; widen and
    narrow one; reload: order and width are kept; one column under 1100px; nothing animates.
  - Answer, a command button with a confirm, and "Start new work" work from their widgets.
  - Switch `github` off: its widget goes; on again: it is back in its place.
  - Switch `home` off: the ribbon has no Home, `#/home` opens Work, Back does not loop. Switch `tree` off too:
    `#/home` opens Plugins. With only `home` on: it says no plugin adds a widget and links to Plugins.
  - Measure in the browser that frames share edges and gaps; screenshot each width and look at it.
- [ ] **Step 5:** Commit: `Draw Home from the home plugin`.

## Done when
`#/home` comes from `home`, its sections from manifests, they can be dragged and widened, with `home` off `#/home` opens
Work, the greps of Task 6 print nothing and `bun run check` passes.
