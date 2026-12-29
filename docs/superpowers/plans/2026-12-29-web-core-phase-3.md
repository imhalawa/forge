# Module Views and `Shell`, Proven on Review: Implementation Plan (Phase 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A plugin ships a browser module that the shell loads and hands a `Shell`. `review` ships the review page and
file list that way, and `packages/web` has no review name or class.

**Architecture:** The manifest names built files under the plugin's `page/` folder. The plugin builder bundles them,
with shared libraries read from `globalThis.forgeShared`. The page server serves them from the folder the core answers
with. The shell mounts them in its own regions, each in an error boundary.

**Tech Stack:** Bun (`Bun.build` with a builder plugin), TypeScript, React 19, Fluent UI, Redux Toolkit, Monaco.

**Spec:** `docs/superpowers/plans/2026-12-29-web-core-workbench.md`, "Design". Its "Global Constraints" and "Review
Focus" apply here unchanged.

## Global Constraints
- Every current review behaviour stays: held files, reviewed marks, reply drafts, keys, full and zen, narrow layouts.
- Unreleased: no migrations, no shims. Old code is deleted. Files under `~/.forge` are never deleted.
- `packages/core` names no vendor.
- Design tokens only; text 13px+; controls named and 24px+; 8px between elements; no motion.
- No comments in TypeScript, lines up to 120, files up to 200 lines. Made-up sample names (`acme-api`, `Widget`).
- Commit straight to `main`, own files only, no attribution line.
- There is no DOM test setup and none is added: tests cover domain functions, checks, builder output and the server;
  UI steps end with browser checks at 1440px, 1000px and 700px wide.

## Assumes done
- **Phase 1:** `packages/web` (`src/adapters`, `page/src`, `test`, `build.ts`), page server as its own process calling
  the core through `call`.
- **Backend move:** `plugins/review` has `manifest.json`, `package.json`, `src/` with the review commands, `read-review`,
  `read-diff` routing, the `review-*` events and `answersFor` for `git` addresses. No task here moves backend code.
- **Phase 2** (`docs/superpowers/plans/2026-12-29-web-core-phase-2.md`), used by these names:
  `packages/sdk/src/contributes.ts` (`View`, `Contributes`), `core/src/plugins/contributes-{schema,checks}.ts`,
  `page/src/domain/contributions.ts` (`Added`, `Contributions`, `contributionsOf`, `activeAddressOf`),
  `containerAfter`, `shownContainer`, `view-container.tsx`, `view-section.tsx`, `pages/side-panes.tsx`, `hooks/use-chat-choice.ts`,
  `useOpenAddress`, `RowAction`, `addsOf`, `told` events, and the sample plugin `packages/core/test/sample-plugin`.
  `reviewActionOf` still adds `{ label: 'Review', icon: 'review', open }`; `route`, `opens`, `accepts`, `hides`,
  `tabbed`, `module` and `style` are still unknown keys.

## Decisions this plan makes where the design is silent or cannot be met
| Gap | Decision |
|---|---|
| Sharing all of `@fluentui/react-icons` is 15.7 MB minified, 3.1 MB gzipped (measured) | Icons are not shared; each plugin bundles the ones it imports. The other listed libraries are shared |
| Monaco's CSS breaks the stylesheet rules | The rules check the declared `style` only. CSS imported by a module is emitted as `<module>.css`; the module links and unlinks it itself through `import.meta.url` |
| Which left container a page with no ribbon item shows | A left container holding a section whose `pages` names the active page is drawn over the kept one, as a dock is today |
| What `hides: ['bottom']` means for a review | The page keeps its own bottom panel state, closed at first. `hides: ['left' \| 'right']` is not built: nothing asks |
| Unsaved text has no `Shell` member | `shell.unsaved(report)`, kept per plugin after the view unmounts |
| `useAsk` cannot wait; `layout` cannot be read | `useAsk(undefined)` asks nothing; `useLayout()` added |
| Page header | `shell.useHeader(header)` added |
| `Shell` members review does not call | `useEvents`, `on`, `useActive`, `usePanes`, `useWidgets`, `Widget`, `useNeedsYou`, `open`, `reveal`, `notify` arrive with their first caller, as does `ask` |

## File Structure
| File | Holds |
|---|---|
| `packages/core/src/plugins/stylesheet-checks.ts` | the four stylesheet rules |
| `packages/plugin-builder/src/build-page.ts`, `shared-modules.ts` | module bundles and virtual modules |
| `packages/web/src/adapters/plugin-page.ts` | the `/plugins/…` route |
| `packages/web/page/src/ui/exports.ts` | what `@imhalawa/forge-web/ui` exports |
| `packages/web/page/src/domain/shell.ts` | the `Shell` types, here so every layer may import them |
| `packages/web/page/src/domain/module-views.ts` | where a view is served, what opens, where it sits, when it unloads |
| `packages/web/page/src/hooks/use-shell.ts` | builds a `Shell` for one plugin and view |
| `packages/web/page/src/organisms/module-view.tsx`, `page-header.tsx`, `side-view.tsx` | loading and boundary; header; a left view placed beside the page |
| `plugins/review/page/src/{review,files}.tsx` | the two view entries |
| `plugins/review/page/src/{pages,organisms,atoms,hooks,domain}/` | the moved review code |
| `plugins/review/build.ts` | Monaco worker and licences |

Add `'ui': ['domain', 'hooks', 'core-client', 'atoms', 'molecules']` to `MAY_IMPORT` in `tools/plugin-layout.ts`.

---

### Task 1: The manifest names a module and a style

**Files:**
- Modify: `packages/sdk/src/contributes.ts`, `packages/core/src/plugins/{contributes-schema,contributes-checks,manifest}.ts`,
  `plugins/README.md`
- Create: `packages/core/src/plugins/stylesheet-checks.ts`
- Test: `packages/core/test/contributes.spec.ts` (drop its unknown-key rows for the new keys), `manifest.spec.ts`,
  `stylesheet-checks.spec.ts`

**Interfaces:**
```ts
type View = {
  id: string; title: string; icon: string
  rows?: string; module?: string; style?: string
  in?: string; where?: 'bottom' | 'page'; pages?: string[]; actions?: Iconed[]; menu?: Titled[]; order?: number
  route?: string; opens?: string[]; accepts?: string; hides?: 'bottom'[]; tabbed?: boolean
}
export const stylesheetProblems: (css: string, pluginId: string) => string[]
```
`module` and `style` are `page/<name>.js` and `page/<name>.css`. `contributes-checks.ts` adds: exactly one of `rows` and
`module`; `route`, `opens`, `accepts`, `hides`, `tabbed` only with `where: 'page'`; `accepts` is offered or asked; a
`style` does not share its stem with any module. `readPlugin` (not `problemsOfPlugin`, which also runs on unbuilt
sources) refuses a `module` or `style` that is missing or resolves outside the folder.

- [ ] **Step 1: Failing tests**
```ts
test.each([
  ['.widget-a { color: #fff }', 'a colour literal'],
  ['.widget-a { color: light-dark(#dff7ff, #12283d) }', 'a colour literal'],
  ['.widget-a { font: 12px/18px var(--code) }', 'text under 13px'],
  ['.widget-a { width: 28vw }', 'a viewport unit'],
  ['.bench .widget-a { gap: 8px }', 'a selector outside widget'],
  ['@media (max-width: 759px) { .file { gap: 8px } }', 'a selector outside widget'],
])('refuses %s', (css, problem) => {
  expect(stylesheetProblems(css, 'widget').join()).toContain(problem)
})

test('accepts tokens, prefixed selectors and media queries', () => {
  const css = '@media (max-width: 759px) { .widget-a, .widget-b:hover > p { color: var(--quiet); font-size: 13px } }'
  expect(stylesheetProblems(css, 'widget')).toEqual([])
})
```
In `manifest.spec.ts`: `readPlugin` of a temp plugin throws `invalid-plugin` naming the file for a missing
`page/widget.js`, for `module: '../outside.js'` with that file present, and for a `style` with `color: #fff`; a view
with both `rows` and `module`, and an unknown view key, are refused.
- [ ] **Step 2:** `bun test packages/core` fails on them. Implement. Passes.
- [ ] **Step 3:** Commit: `Let a plugin view name a module and a stylesheet`.

### Task 2: The builder bundles page modules

**Files:**
- Create: `packages/plugin-builder/src/build-page.ts`, `shared-modules.ts`, `packages/plugin-builder/test/build-page.spec.ts`
- Modify: `build-plugin.ts`, `names-in-code.ts`, `packages/core/src/plugins/plugin-host.ts`, `plugin-overview.ts`,
  `tools/check.ts`, `tsconfig.json` (exclude `plugins/*/page`)
- Test: `packages/core/test/view-only-plugin.spec.ts`

**Interfaces:**
```ts
export const SHARED = ['react', 'react/jsx-runtime', 'react-dom', '@fluentui/react-components', '@reduxjs/toolkit',
  'react-redux', '@imhalawa/forge-web/ui'] as const
export const buildPage: (source: string, output: string, modules: string[], styles: string[]) => Promise<void>
```
- Each module `page/<name>.js` is built from `page/src/<name>.tsx`; each style is copied from `page/src/`. One
  `Bun.build`, `target: 'browser'`, `splitting: true`, chunks `chunk-[hash].[ext]`, `external: ['*.ttf']`,
  `process.env.NODE_ENV` `"production"`. A shared import resolves to a virtual module whose whole text is
  `module.exports = globalThis.forgeShared["<name>"]`.
- A plugin with no file in `src/` gets no `main.js`. `PluginHost.start` then keeps it loaded with no process, and
  `overviewOf` answers `running`. `LoadedPlugin.process` becomes optional.
- `askedIn` also matches `.useAsk(`, `.ask(` and `.act(`, so a view's asks show in the add dialog and in `asks`.
- `check.ts` replaces the fixed `PAGE_TYPES` with one `tsc -p` step per `{packages,plugins}/*/page/tsconfig.json`.

- [ ] **Step 1: Failing tests** in `build-page.spec.ts`, on a temp plugin whose `page/src/widget.tsx` is
  `import { useState } from 'react'; export default () => { const [x] = useState('Widget'); return <p>{x}</p> }`:
```ts
const built = readFileSync(join(output, 'page', 'widget.js'), 'utf8')
expect(built).toContain('forgeShared')
expect(built).not.toContain('jsx-dev-runtime')
expect(built).not.toContain('__CLIENT_INTERNALS')
expect(existsSync(join(output, 'main.js'))).toBe(false)
Object.assign(globalThis, { forgeShared: { 'react': React, 'react/jsx-runtime': jsxRuntime } })
expect(typeof (await import(join(output, 'page', 'widget.js'))).default).toBe('function')
```
  Plus: `expect(askedIn("shell.useAsk<Widget>('read-widget', address)")).toEqual(['read-widget'])`.
  In `view-only-plugin.spec.ts`: a host that starts a built plugin with no `main.js` lists it with `state: 'running'`
  and no `problem`, and `switch(id, false)` leaves it `stopped`.
- [ ] **Step 2:** Fail. Implement. `bun run check` passes.
- [ ] **Step 3:** Commit: `Build the page modules a plugin ships`.

### Task 3: The page server serves a running plugin's `page/` folder

**Files:**
- Create: `packages/web/src/adapters/plugin-page.ts`, `packages/web/test/plugin-page.spec.ts`
- Modify: `packages/web/src/adapters/web-server.ts`, `page-files.ts` (export its tag and gzip serving, one way),
  `packages/core/src/core-methods.ts`, `plugins/plugin-host.ts`, `plugin-overview.ts`

**Interfaces:**
- `PluginHost.folderOf(id: string): { folder: string; version: string } | undefined`, running plugins only.
- Core method for clients `plugins.page({ plugin }): { folder, version } | null`. Not in `ALLOWED_METHODS`.
- `PluginOverview.built?: string`: the modification time of its `page/` folder (a build makes the folder anew).
- `GET /plugins/<id>/<version>/<file>`, no key, host check as for other files. `<file>` is
  `^[a-z0-9-]+(\.[a-z0-9-]+)*\.(js|css|ttf)$`, read from `<folder>/page/`.

- [ ] **Step 1: Failing tests**, with a `call` that answers `plugins.page` for `widget` from a temp folder:
  `/plugins/widget/1.0.0/widget.js` is 200 with `text/javascript`, `nosniff` and the CSP, without a key; `.css` and
  `chunk-ab12.js` likewise; 404 for another version, a plugin that answers `null`, `..%2fmanifest.json`,
  `%2e%2e/manifest.json`, `sub/a.js`, `notes.txt`, and a wrong `Host`. `POST /api/call` with `plugins.page` is
  `refused`.
- [ ] **Step 2:** Fail. Implement. Pass. Commit: `Serve the page folder of a running plugin`.

### Task 4: The shell loads module views and hands them a `Shell`

**Files:**
- Create: `packages/web/page/src/ui/exports.ts`, `domain/shell.ts`, `domain/failure.ts` (`Failure`, `NOT_RUNNING`, moved out
  of `core-client.ts` so `ui` never reads the key), `domain/module-views.ts`, `hooks/use-shell.ts`,
  `organisms/module-view.tsx`, `organisms/page-header.tsx`, `packages/web/test/module-views.spec.ts`,
  `packages/core/test/sample-plugin/page/src/{inspect,broken}.tsx`
- Modify: `packages/web/package.json` (`"exports": { "./ui": "./page/src/ui/exports.ts" }`), `app.tsx` (sets
  `globalThis.forgeShared` before the first render), `domain/contributions.ts`, `pages/{rows-page,side-panes}.tsx`,
  `organisms/{view-section,bottom-panel}.tsx`, `domain/manifest-facts.ts` (`addsOf` adds "Runs code in this page" under
  `Also` when a view has a module)

**Interfaces** (`domain/shell.ts`):
```ts
export type Layout = 'page' | 'full' | 'zen'
export type HeaderItem = { id: string; label: string; icon: ReactElement; keys?: string }
export type HeaderAction = HeaderItem & {
  text?: string; isMain?: boolean; isDisabled?: boolean
  press?: () => void
  items?: (HeaderItem & { press: () => void })[]
}
export type PageHeader = {
  name: string; about?: string; tooltip?: string
  progress?: { value: number; max: number; text: string }
  marks?: { icon: ReactElement; text: string }[]
  note?: string
  actions: HeaderAction[][]
}
export type Shell = {
  useAsk: <Value>(name: string | undefined, address?: string, input?: unknown) =>
    { value?: Value; problem?: Failure; reload: () => Promise<void> }
  act: <Value>(name: string, address?: string, input?: unknown) => Promise<Value>
  useKept: <Value>(key: string, first: Value) => readonly [Value, (next: Value) => void]
  useContext: <Value>(name: string) => readonly [Value | undefined, (next: Value) => void]
  useLayout: () => Layout
  layout: (mode: Layout) => void
  useHeader: (header: PageHeader) => void
  title: (text: string) => void
  confirm: (question: { title: string; text: string; yes: string; other?: string }) =>
    Promise<'yes' | 'other' | undefined>
  unsaved: (report: () => boolean) => void
}
export type ViewProps = { shell: Shell; address?: string }
```
- `act` adds the `commandId` and resolves after the questions at `address` are asked again.
- `useHeader` writes to a store only `page-header.tsx` subscribes to, so a view passing a new object each render does
  not loop. The header draws what `review-head.tsx` draws today: hidden title in page layout, no title in zen.
- `exports.ts` exports: the `Shell` types, `Failure`, `Tool`, `PressButton`, `IconButton`, `Empty`, `Markdown`,
  `ProblemNotice`, `useMedia`, `withCommandKey`, `WORD_START`, `CODE_FONT`. No side effects on import.
- `domain/module-views.ts`; `contributionsOf` uses it, so `Added<View>` gains `url` and `styleUrl`:
```ts
export type Served = { url?: string; styleUrl?: string }
export const servedOf: (plugin: PluginOverview, view: View) => Served
```
  `url` is `/plugins/<id>/<version>/<name>.js?v=<built>`, `styleUrl` likewise; a view with `rows` gets neither.
- `module-view.tsx`: `import(url)`, links `styleUrl`, one error boundary that shows the message for a render error and
  a failed import ("Forge was rebuilt. Reload this page." for the latter).

- [ ] **Step 1: Failing test**
```ts
const widget = { id: 'widget', version: '1.0.0', built: '7' } as PluginOverview
const view = { id: 'all', title: 'All', icon: 'story', where: 'page', module: 'page/all.js', style: 'page/styles.css' }
expect(servedOf(widget, view as View)).toEqual({
  url: '/plugins/widget/1.0.0/all.js?v=7', styleUrl: '/plugins/widget/1.0.0/styles.css?v=7',
})
expect(servedOf(widget, { ...view, module: undefined, style: undefined, rows: 'list-all' } as View)).toEqual({})
```
- [ ] **Step 2:** Fail. Implement; `#/view/<plugin:view>/<address>` mounts a module page view, and containers and the
  bottom panel mount module sections and tabs. Tests and `bun run check` pass.
- [ ] **Step 3:** Give the sample plugin a module page view calling each `Shell` member and a second view that throws.
  Build and zip it as Phase 2 Task 3 does and add it on Plugins: the dialog says it runs code in the page; its page
  shows the header and works under the CSP with no console error; the throwing view shows a message in its region only.
- [ ] **Step 4:** Commit: `Load the views a plugin ships, with a Shell`.

### Task 5: A page view behaves like a page of the shell

**Files:**
- Modify: `domain/{contributions,module-views,place,open-pages}.ts`, `hooks/{use-open-pages,use-chat-choice}.ts`,
  `organisms/{page-tabs,view-section,work-row}.tsx`, `pages/{place-content,open-page,side-panes,workbench,task-page}.tsx`,
  `domain/left-pane.ts`, `core/src/plugins/contributes-checks.ts`
- Create: `organisms/side-view.tsx`
- Test: `packages/web/test/{module-views,left-pane,page-rules}.spec.ts`

**Interfaces:**
```ts
export const viewAt: (views: Added<View>[], page: string, name?: string, item?: string) =>
  { view: Added<View>; address?: string } | undefined
export const openers: (views: Added<View>[], address: string) => Added<View>[]
export const hashOf: (view: Added<View>, address: string) => string
export const rowActions: (actions: RowAction[], address: string, views: Added<View>[]) => RowAction[]
export const pageContainer: (current: string, added: Contributions) => string | undefined
```
- The current page of a module view is its key; `appliesTo` and `activeAddressOf` use it and the view's address.
- `route` gives `#/<route>/<address>`; without it `#/view/<plugin:view>/<address>`.
- `pageContainer` answers the left container holding a section whose `pages` names the current page. It is drawn over
  the kept `ribbon-container`, which it never changes.
- `#/open/<address>` tries `openers` in order; `accepts` answering a problem or nothing means no; then the task page.
- `rowActions` puts `{ label: view.title, icon: view.icon, open: address }` first for each opener no action opens.
- `tabbed: true` gives the page a tab with the view's icon; its title is what the view passed to `shell.title`. A
  section calling `title` sets its own header.
- The sessions of a module page are those of its address (as `builders` today), and chat reads the context `session`
  as `{ address, session }`, used only when `address` matches.
- `side-view.tsx`: for a section whose `pages` names the current module page. In page layout from 1100px it sits in the
  left pane; in full layout and under 1100px beside the page, with a divider on the kept left width and a show/hide
  button the shell adds to the header; under 760px a collapsed `details`. Zen hides it.

- [ ] **Step 1: Failing tests**, with `view = { key: 'widget:all', id: 'all', plugin: 'widget', route: 'widget',
  opens: ['acme:'], title: 'Inspect', icon: 'story', where: 'page' }`:
```ts
expect(hashOf(view, 'acme:api')).toBe('#/widget/acme%3Aapi')
expect(viewAt([view], 'widget', 'acme:api')).toEqual({ view, address: 'acme:api' })
expect(openers([view], 'acme:api')).toEqual([view])
expect(openers([view], 'other:api')).toEqual([])
expect(rowActions([], 'acme:api', [view])).toEqual([{ label: 'Inspect', icon: 'story', open: 'acme:api' }])
expect(rowActions([{ label: 'Go', open: 'acme:api' }], 'acme:api', [view])).toHaveLength(1)
```
  In `left-pane.spec.ts`: with a section `{ in: 'widget:side', pages: ['widget:all'] }` and the left container
  `widget:side`, `pageContainer('widget:all', added)` is `'widget:side'` and `pageContainer('work', added)` is
  `undefined`.
- [ ] **Step 2:** Fail. Implement with the sample plugin; the review special cases stay until Task 7.
- [ ] **Step 3:** Browser check the sample with a left section at the three widths: tab opens and closes, `#/open` lands
  on it, the section moves beside the page, the left toggle and divider work. Commit: `Treat a plugin page like any page`.

### Task 6: Review uses only `Shell` and complies, still in place

No behaviour changes. The point is that Task 7 is a move.

**Files** (all under `packages/web/page/src`): `pages/review-page.tsx`, `pages/review-route.tsx`,
`organisms/{review-head,files-pane,file-list,file-diff,code-diff,thread,diff-comments}.tsx`,
`hooks/{use-review,use-review-scroll,use-diff-editor,use-view-zones,use-draft,editor-setup}.ts`, `review.css`,
`app.css`, `workbench.css`, `pages/{workbench,place-content,side-panes}.tsx`, `hooks/use-chat-choice.ts`; create `pages/files-view.tsx`; delete
`organisms/review-head.tsx`, `organisms/files-pane.tsx`, `hooks/use-review-layout.ts`, `molecules/view-menu.tsx`.

**Interfaces:**
- `ReviewPage({ shell, address }: ViewProps)` and `FilesView({ shell, address }: ViewProps)` are default exports. No
  review file imports the store, `core-client` or the workbench.
- The header is `useHeader`; View becomes a `HeaderAction` with `items`; the question is `shell.confirm`; errors and
  queries go through `shell.useAsk` (`undefined` name until a file is near the view and open) and `shell.act`.
- The two views share, through `useContext`, each value carrying `address`:
  `review:shown` `{ path }`, `review:pick` `{ path, at }`, `review:fold` `{ isOpen, at }`. `at` counts up, so picking
  the same file scrolls again; a value already there on mount is ignored.
- The page writes the context `session` from `review.session`.
- `shell.unsaved(() => typed draft || replyTexts.hasAny())` replaces the `beforeunload` listener in `use-draft`; the
  draft clears itself on unmount. The shell warns on `beforeunload` when any report is true.
- No top-level side effects: the listeners in `use-view-zones.ts`, `MonacoEnvironment` and the themes in
  `editor-setup.ts` move into one set-up function each, run once on first use.
- `review.css` passes `stylesheetProblems(css, 'review')`: every selector starts with `.review`; layout comes from
  `.review[data-layout]`, not `.bench`; the fold colours become a `--fold` token in `app.css`. The review-only rules of
  `app.css` and `workbench.css` (`.file`, `.lines`, `.comment*`, `.picked`, `.file-list`, `.file-name`, `.zone`) move
  into it, renamed `review-*` in the markup too.

- [ ] **Step 1: Failing test** `packages/web/test/review-style.spec.ts`:
  `expect(stylesheetProblems(readFileSync(REVIEW_CSS, 'utf8'), 'review')).toEqual([])`.
- [ ] **Step 2:** Fail. Make the changes. `bun run check` passes.
- [ ] **Step 3:** Browser check a review with a comment, a thread and a suggestion at the three widths: keys
  `c j k n p s v f z a`, ⌘Enter, Escape; mark a file as reviewed, reload a changed file, approve part and all; pick a file twice; chat
  picks the attached session; leaving with an unsent reply warns. Screenshot before and after match.
- [ ] **Step 4:** Commit: `Keep the review behind the Shell it will ship with`.

### Task 7: `review` ships the review

One commit: no point between the move and the deletions leaves a single way.

**Files:**
- Move (`git mv`) from `packages/web/page/src` to `plugins/review/page/src`: `pages/review-page.tsx`, `files-view.tsx`;
  `organisms/{file-list,file-diff,code-diff,thread,diff-comments}.tsx`; `atoms/{counts,path-name}.tsx`;
  `hooks/{use-review,use-review-actions,use-review-scroll,use-diff-editor,use-editor-input,use-view-zones,use-draft,use-held,use-near-view,use-shortcuts,use-width,editor-setup}.ts`;
  `domain/{review,review-rules,diff-sides,file-groups,thread-mark,change-stops,kept-texts}.ts`; `review.css` as
  `styles.css`. Move `packages/web/test/{review-rules,review-focus,thread-mark,diff-sides,file-groups}.spec.ts` to
  `plugins/review/test`, and `review-style.spec.ts` with them.
- Create: `plugins/review/page/{tsconfig.json,src/css.d.ts,src/review.tsx,src/files.tsx}`, `plugins/review/build.ts`,
  `plugins/review/page/src/domain/address.ts` (`folderOf`, which `plugin-needs.ts` keeps for the shell if still used
  there, else loses).
- Moved files import `Tool`, `Empty`, `Markdown`, `ProblemNotice`, `useMedia`, `withCommandKey`, `WORD_START`,
  `CODE_FONT` and the `Shell` types from `@imhalawa/forge-web/ui`; `DIFF_QUERY` and `REVIEW_QUERY` become constants in
  `domain/address.ts`; no relative import reaches `packages/web`.
- Delete from `packages/web/page/src`: `pages/review-route.tsx`; in `domain/plugin-needs.ts` `REVIEW_QUERY`,
  `DIFF_QUERY`, `reviewerIn`, `isReviewable`, `reviewActionOf`.
- Modify:

| File | Change |
|---|---|
| `plugins/review/manifest.json` | `contributes` below, keeping the `announce` of Phase 2 (`review-approved`, `review-sent`; add it and their `text` and `show` if the backend move left them out); `asks` names those of `mark-reviewed`, `open-in-editor`, `read-diff` it does not offer, which the builder cannot find in `change(name)` calls and constants |
| `plugins/review/package.json` | `@imhalawa/forge-web`, `@imhalawa/veneer`, `monaco-editor`, `react`, Fluent, icons, types |
| `plugins/review/src` | wherever a `review-*` event is published, also `core.changed(address)`, so the page still refreshes |
| `packages/web/src/adapters/told-events.ts` | drop any `review-*` name |
| `packages/web/package.json`, `build.ts`, `src/adapters/page-files.ts` | drop `monaco-editor`, the worker, font and licences |
| `packages/core/src/plugins/contributes-checks.ts` | `review` leaves the shell's page names in the `pages` rule |
| `hooks/use-chat-choice.ts`, `pages/{open-page,place-content,side-panes,workbench,task-page,outline-page}.tsx`, `organisms/{work-row,left-pane,chat-pane}.tsx` | the generic paths of Task 5 only; delete `DOCKS`; rename `isReviewing` to `isOnAddress`, `data-review` to `data-module-page` |
| `domain/{place,open-pages,contributions}.ts`, `atoms/page-icons.ts` | no review branch or icon key |
| `atoms/node-icon.tsx`, and every row action or manifest with icon `review` | rename the icon `eye` |
| `plugins/README.md`, `GLOSSARY-MAP.md` | a view may import `@imhalawa/forge-web/ui`; review owns its page |

**Interfaces:**
```json
"contributes": {
  "containers": [{ "id": "files", "title": "Files", "icon": "eye", "where": "left" }],
  "views": [
    { "id": "review", "title": "Review", "icon": "eye", "where": "page", "module": "page/review.js",
      "style": "page/styles.css", "route": "review", "opens": ["git:"], "accepts": "read-review",
      "hides": ["bottom"], "tabbed": true },
    { "id": "files", "title": "Changed files", "icon": "eye", "in": "files", "pages": ["review"],
      "module": "page/files.js", "style": "page/styles.css" }
  ]
}
```
- `files.tsx` titles its section `Changed files (<n>)`; `review.tsx` titles the tab `Review <folder name>`.
- `review.tsx` links `new URL('./review.css', import.meta.url)` while mounted (Monaco's CSS); the worker is
  `new Worker(new URL('./editor.worker.js', import.meta.url), { type: 'module' })`.
- `build.ts` exports `build(outputFolder)`: builds `page/editor.worker.js` and copies `codicon.ttf`,
  `monaco-license.txt`, `monaco-notices.txt` into `page/`, as `packages/web/build.ts` does today.

- [ ] **Step 1: Failing test** `plugins/review/test/page-build.spec.ts`: after `buildPlugin` into a temp folder,
  `page/{review.js,files.js,styles.css,review.css,editor.worker.js,codicon.ttf}` exist, `readPlugin` accepts the folder,
  and some built `.js` contains `editor.worker.js` with `import.meta.url`.
- [ ] **Step 2:** Fail. Move and edit. `bun install`; `bun run check` passes.
- [ ] **Step 3:** Both print nothing:
```sh
git grep -niE "(^|[^p])review|read-diff|monaco" -- packages/web ':!*.md'
git grep -n "from '.*packages/web" -- plugins
```
- [ ] **Step 4:** `bun run stop && bun run build-claude && bun run start`. Repeat Task 6's checks, plus: Review buttons
  on a task row and a delivery row; `#/open/git:<folder>`; a review tab survives reload; the Activity and News entries
  for send and approve; an agent's suggested comment appears without reload; no console or CSP error.
- [ ] **Step 5:** Commit: `Ship the review from the review plugin`.

### Task 8: A switched-off or updated plugin leaves without losing text

**Files:** Modify `domain/module-views.ts`, `organisms/module-view.tsx`, `pages/workbench.tsx`,
`packages/web/test/module-views.spec.ts`.

**Interfaces:**
```ts
export type Unload = 'keep' | 'ask' | 'drop'
export const unloadOf: (loadedUrl: string, views: Added<View>[], hasUnsaved: boolean) => Unload
```
`keep` while `loadedUrl` is still among `views`. Else `ask` with unsaved text (the view stays mounted; a confirm
"Reload the page? Unsent text is lost."), else `drop`: unmount, remove the stylesheet, show "Reload this page" with a
reload button. A newer version is never imported beside an older one.

- [ ] **Step 1: Failing tests**
```ts
expect(unloadOf(view.url, [view], true)).toBe('keep')
expect(unloadOf(view.url, [], false)).toBe('drop')
expect(unloadOf(view.url, [{ ...view, url: `${view.url}1` }], true)).toBe('ask')
```
- [ ] **Step 2:** Fail. Implement. Pass.
- [ ] **Step 3:** Browser check: type a reply without sending, go to Plugins, switch `review` off: a confirm appears;
  cancel keeps the text after switching it on again without a reload; accept reloads. Switch off with nothing typed: no
  confirm, the review region asks for a reload, its Review buttons are gone. Kill nothing else: the rest of the page
  works throughout.
- [ ] **Step 4:** `bun run check` passes. Commit: `Ask before a changed plugin takes unsent text with it`.

## Done when
`review` ships the review, the greps of Task 7 print nothing, `bun run check` passes, and Review Focus 2 and 3 are shown
in the browser (Task 8 step 3, Task 4 step 3).
