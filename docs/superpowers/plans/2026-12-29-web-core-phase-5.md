# Tasks and the Task Page Move to `tree` (Phase 5)

**Goal:** `plugins/tree` draws the Work ribbon item, the Tasks list and the task page from its manifest.
`packages/web` has no task code.

**Spec:** `2026-12-29-web-core-workbench.md`, "Phases", "Tasks list: parent tasks only" and the Phase 5 line. Its
"Global Constraints" and "Review Focus" apply.

## What `tree` adds to its manifest
| Key | Entry |
|---|---|
| `ribbon` | `work`: title Work, icon `task`, `page: work`, `left: tasks`, `order: 0` |
| `containers` | `tasks`: title Work, left |
| `views` | `tasks`: section of `tasks`, `page/tasks.js`, no `pages` |
| `views` | `work`: page, `route: work`, `tabbed`, `page/task.js` |
| `search` | `{ query: 'search-tasks', title: 'Tasks', icon: 'task' }` |

## Shell interfaces
All generic; none names a task, `tree` or a plugin query.

| Interface | Change |
|---|---|
| `ViewProps` | gains `item` (`#/<route>/<address>/<item>`); not part of the module's React key |
| `context:active` | a page tells `{ at, address, scope, all, part }`; ignored unless `at` is the address now shown. Feeds chat choice, Agents tab and the active address |
| `isOnAddress` | only a view with an address that also hides a region takes the whole bench |
| Section module key | includes the address only for a section with `pages` |
| `PageHeader` | `isNamed` keeps the title visible; `HeaderAction.href` makes an action a link |
| Ribbon item with `page` | links to the view's last open tab, else its route |
| Tabs | a page with a title key is stored once the module told its title |
| Left pane default | the `left` of the first ribbon item that has one; none, no pane |
| `#/home` without Home | the first ribbon item with a page, else Plugins |
| `#/open/<address>` | a view that `opens` it, else the first ribbon page, else the shell's row page |
| `search` | `{ query, title, icon }`; its title is a switcher tab; asked with empty text too; rows with a `#/` url open it, with a `state` show a standing |
| `@imhalawa/forge-web/ui` | adds `ActionButtons` helpers, row parts, the provider link and `Outline` |

## Files
| Where | What |
|---|---|
| `plugins/tree/page/src/tasks.tsx` | the parent-task list, current row marked |
| `plugins/tree/page/src/task.tsx` | resolves the route to task and part, tells `context:active`, header, title |
| `plugins/tree/page/src/organisms/`, `molecules/` | parts table and details, moved from `task-page.tsx` and `part-rows.tsx` |
| `plugins/tree/page/src/domain/task-route.ts` | route to task, part and canonical hash |
| `plugins/tree/page/src/tasks.css` | the moved rules, renamed `tree-*` |
| `plugins/tree/src/queries/search-tasks.ts`, `domain/find-tasks.ts`, `adapters/tasks.ts` | switcher rows |
| `packages/web/page/src` | delete `task-page.tsx`, `task-tree.tsx`, `part-rows.tsx`, `use-work.ts` and Work's hard-coding |
| `packages/sdk/src/contributes.ts`, `packages/core/src/plugins` | `search` shape, `work` leaves the page words |
| `plugins/README.md`, `GLOSSARY.md` files | the manifest and `Shell` changes |

## Commits
1. Shell interfaces the task page needs (no behaviour change).
2. The switcher lists tasks from `tree`'s search.
3. Work comes from `tree`: list, page, and the shell code deleted.

## Tests
- Shell domain: item kept by `viewAt`; `isOnAddress` needs `hides`; active work ignored for another address; ribbon
  link; left default; `#/home` and `#/open` fallbacks.
- `tree`: route resolution (bare, part, child address, unknown); search matching and part row; page build of
  `tasks.js` and `task.js`.
- In the browser on an isolated `FORGE_HOME`: task page and list wide and under 1100px, part reload, child address,
  unknown address, tabs, switcher, review then task, `tree` off.

## Changes of behaviour
- The container "Work" holds a "Tasks" section, so two headers stack.
- The task title, "x of y done" and "Open in …" are the shell's page header.
- Pressing Work opens the left pane, as every ribbon item does.
- The switcher's task rows come after a query, not from memory.
- `#/work` and `#/work/<child>` are replaced by the task's own address.
