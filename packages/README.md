# Forge core and plugins

Forge is a small core that connects plugins. The core knows addresses, links, contracts, requests and events. It names no tool, and it never reads what a plugin means.

This runs beside the Forge in `src/`, which stays the active one. It has its own database (`~/.forge/core.db`) and socket (`~/.forge/core.sock`), and only reads the old store.

| Folder | Holds |
|---|---|
| `packages/core` | the core |
| `packages/sdk` | what a plugin or client imports |
| `packages/contracts` | the named agreements between plugins |
| `packages/plugin-builder` | builds a plugin |
| `packages/veneer` | the component kit, a link to `src/kit` |
| `plugins/<id>` | one plugin each, a project of its own |

```
bun install                                  links the packages, done for you by the commands below
bun tools/start-forge.ts                     builds every plugin, starts the core, prints the web address
bun tools/build-plugins.ts [id...]           builds into dist/plugins
bun tools/check-packages.ts [folder...]      types, style, layout and tests
```

Every plugin also works from its own folder: `bun run build`, `bun test` and `bun run types`.

## Where it stands

Every plugin runs and is connected. The Forge in `src/` stays the active one, so two things are read-only until you switch:

| Plugin | Now | To let it write |
|---|---|---|
| `delivery` | mirrors the runs of the old store | set `source` to `own` |
| `jira` | mirrors the tickets of the old store | set `source` to `token` or `agent` |

Not done yet: starting a real Claude session from the `claude` plugin has never been tried, the mod has no cards, tracker or terminal review, and the workflow skills still belong to the old Forge.

The Claude parts are not installed by the start command. `bun plugins/claude/build-session.ts` and `bun plugins/claude-mod/build-mod.ts` make the installable folders in `dist/`.

To stop the core: `kill $(cat ~/.forge/core.lock)`.

## The words

- **Address:** `<plugin id>:<anything>`, such as `notes:42`. The part before the first `:` is the plugin that answers for it.
- **Link:** `{ from, name, to }` between two addresses. Names look like `work.contains`.
- **Contract:** a plain name that says what happens, such as `read-ticket`. A breaking change gets a new name. A `read` is safe to repeat, an `action` changes something, an `event` is sent.
- **Action:** needs an `actionId` made by the asker. The same id is never done twice. `unknown-outcome` means it stopped midway: look at the real state first.
- **Event:** stored, then delivered. A listener may see one twice.

Links in use: `work.contains` (story to sub-task), `work.waits-on`, `work.delivers` (ticket to pull request), `change.built-in` (pull request to working folder), `change.built-on` (pull request to its base), `deploy.runs` (pull request to deploy), `agent.works-on` (session to working folder), `agent.follows` (session to ticket), `delivery.has-part` (run to part).

## A plugin

Every plugin has the same files:

| File | Holds |
|---|---|
| `manifest.json` | what the plugin is. Always there: nothing runs without it |
| `settings.schema.json` | what the user can set. Left out when there is nothing to set |
| `package.json`, `tsconfig.json` | the project |
| `GLOSSARY.md` | its words, see `plugins/GLOSSARY-MAP.md` |
| `src/`, `test/` | the code |

What the user chose is never in the plugin. It is in `~/.forge/config/plugins/<id>.json`.

`manifest.json`:

```json
{
  "id": "notes",
  "name": "Notes",
  "version": "1.0.0",
  "description": "Keeps your notes, and shows them on a page.",
  "author": { "name": "Acme", "url": "https://example.com" },
  "icon": "story",
  "minForgeVersion": "1.1.0",
  "uses": { "programs": [], "websites": ["notes.example.com"] },
  "views": [{ "id": "all", "title": "Notes", "icon": "story" }],
  "offers": ["read-tree-node", "read-view"],
  "sends": ["view-updated"],
  "agentTools": ["read-view"]
}
```

| Field | Says |
|---|---|
| `description`, `author`, `icon` | what it is and who made it. `author.url` may be left out. An icon is a name from `plugins/web/page/src/atoms/node-icon.tsx` |
| `minForgeVersion` | the oldest Forge it works with |
| `uses` | the programs it starts and the websites it reaches. People see this before they add it. It is what the plugin says, Forge does not enforce it |
| `runsIn` | only for a plugin that another app runs, such as `"Claude"`. Forge lists it and never starts it. Every other plugin is started from `src/main.ts`, so it says nothing |
| `offers`, `asks`, `sends`, `listensTo` | the contracts it answers, the ones it asks, the events it tells, and the events it waits for |
| `answersForOthers` | the contracts it also answers for things of another plugin: `{ "read-tree-node": ["books"] }`, or `["all"]` |
| `views` | the pages it adds. Every interface draws them itself |
| `agentTools` | what an agent may ask, out of its own `offers`. Forge's own plugins list only reads |

A field Forge does not know is refused, so a spelling mistake shows at once.

`settings.schema.json`. Each setting needs a `title` and a `description`, and a secret has `"secret": true`:

```json
{
  "type": "object",
  "properties": {
    "folder": { "title": "Folder", "description": "Where the notes are.", "type": "string", "default": "notes" },
    "token": {
      "title": "Token",
      "description": "Reads the notes.",
      "secret": true,
      "default": { "env": "NOTES_TOKEN" }
    }
  }
}
```

### The code

A folder is only there when it has a file. `bun tools/check-style.ts` refuses an import the table does not allow, and a file called `types`, `utils` or `helpers`.

| In `src/` | Holds | May import |
|---|---|---|
| `main.ts` | the wiring: one line per contract, event and timer | everything |
| `settings.ts` | the type of the settings | |
| `contracts/` | one file per contract, with its name | `domain`, `adapters`, `store` |
| `jobs/` | what runs on a timer or an event | `domain`, `adapters`, `store` |
| `store/` | what the plugin keeps in the core | `domain`, `adapters` |
| `adapters/` | everything outside: programs, websites, files, other plugins | `domain` |
| `domain/` | the things of this plugin and their rules | nothing |

The web page has `pages`, `organisms`, `molecules` and `atoms`, each using only the ones after it, with `hooks`, `core-client` and `domain` below them.

A page is asked with `read-view` at `<plugin>:<view id>`, and answers `{ roots: [{ address, node, children }] }`. Send `view-updated` when its rows change, and open pages read it again. `src/contracts/read-view.ts`:

```ts
export const readView = async ({ address, core }: Asked<Settings>) => {
  if (address !== 'notes:all') return undefined
  const notes = await core.list<Note>('notes')
  return { roots: notes.map(note => ({ address: note.key, node: toNode(note.value) })) }
}
```

`plugins/<id>/src/main.ts`:

```ts
import { Plugin } from '@imhalawa/forge-sdk'

import { readTreeNode } from './contracts/read-tree-node'
import { readView } from './contracts/read-view'
import { refreshNotes } from './jobs/refresh-notes'
import type { Settings } from './settings'

const REFRESH_SECONDS = 30

const plugin = new Plugin<Settings>()

plugin
  .offer('read-tree-node', readTreeNode)
  .offer('read-view', readView)
  .every(REFRESH_SECONDS, refreshNotes)
  .start()
```

- The id and version come from `manifest.json`, so they are written once.
- An answer gets `{ address, input, actionId, core, settings, dataFolder }`. It returns the value. `undefined` means "I know nothing about this". An action with nothing to say returns `{}`.
- To say no, throw `new Problem('refused', 'why, in plain words', { fix, url })`.
- `core` has `request`, `requestMany`, `requestEveryone`, `publish`, `link`, `unlink`, `links`, `commit`, `get`, `list`, `put`, `delete`. The types are in `packages/sdk/src/core-calls.ts` and `core-types.ts`.
- A secret setting arrives as its value, or `undefined` when it was not found.
- Settings the plugin has no use for are not added.
- Standard output belongs to the core. Write to standard error, with `logProblem`.
- `readOldStore` and `readOldConfig` read the old Forge's database and settings. Nothing writes them.
- Extra files go in `assets/` or `skills/`, and are copied into the build. `build.ts`, exporting `build(outputFolder)`, does anything more.

A plugin imports `@imhalawa/forge-sdk`, and never the core or another plugin.
