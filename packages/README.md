# Forge core and plugins

Forge is a small core that connects plugins. The core knows addresses, links, queries, commands and events. It names no tool, and it never reads what a plugin means.

This runs beside the Forge in `src/`, which stays the active one. It has its own database (`~/.forge/core.db`) and socket (`~/.forge/core.sock`), and only reads the old store.

| Folder | Holds |
|---|---|
| `packages/core` | the core |
| `packages/sdk` | what a plugin or client imports |
| `packages/catalog` | the queries, commands and events plugins share, with their inputs and outputs |
| `packages/plugin-builder` | builds a plugin |
| `packages/veneer` | the component kit, a link to `src/kit` |
| `plugins/<id>` | one plugin each, a project of its own |

```
bun install                                  links the packages, done for you by the commands below
bun tools/start-forge.ts                     builds every plugin, starts the core, prints the web address
bun run create-plugin <id>                   makes a new plugin that works
bun tools/build-plugins.ts [id...]           builds into dist/plugins
bun tools/check-packages.ts [folder...]      types, style, layout and tests
```

Every plugin also works from its own folder: `bun run build`, `bun test` and `bun run types`.

## Where it stands

Every plugin runs and is connected. The Forge in `src/` stays the active one, so two things are read-only until you switch:

| Plugin | Now | To let it write |
|---|---|---|
| `delivery` | mirrors the runs of the old store | set `source` to `own` |
| `jira` | mirrors the tickets of the old store | set `source` to `jira` |

Not done yet: starting a real Claude session from the `claude` plugin has never been tried, the mod has no cards, tracker or terminal review, and the workflow skills still belong to the old Forge.

The Claude parts are not installed by the start command. `bun plugins/claude/build-session.ts` and `bun plugins/claude-mod/build-mod.ts` make the installable folders in `dist/`.

To stop the core: `kill $(cat ~/.forge/core.lock)`.

## The words

- **Address:** `<plugin id>:<anything>`, such as `notes:42`. The part before the first `:` is the plugin that answers for it.
- **Link:** `{ from, name, to }` between two addresses. Names look like `work.contains`.
- **Query:** a question by a plain name, such as `read-ticket`. Safe to repeat.
- **Command:** changes something, such as `merge-change`. It needs a `commandId` made by the asker, and the same id is never done twice. `unknown-outcome` means it stopped midway: look at the real state first.
- **Event:** something that happened. Stored, then delivered. A listener may see one twice.
- **Catalog:** everything above that Forge knows by name. A breaking change gets a new name.

Links in use: `work.contains` (story to sub-task), `work.waits-on`, `work.delivers` (ticket to pull request), `change.built-in` (pull request to working folder), `change.built-on` (pull request to its base), `deploy.runs` (pull request to deploy), `agent.works-on` (session to working folder), `agent.follows` (session to ticket), `delivery.has-part` (run to part).

## A plugin

`bun run create-plugin notes` makes one that works. You write what goes in and what comes out; the folder a file is in, and its name, say the rest.

```
plugins/notes/
  manifest.json              what it is
  settings.schema.json       what the user can set, left out when there is nothing
  GLOSSARY.md                its words
  src/queries/read-notes.ts
  src/commands/add-to-notes.ts
  src/listeners/ticket-updated.ts
  src/jobs/refresh-notes.ts
```

There is no main file and nothing to register. The build makes both. What the user chose is never in the plugin, but in `~/.forge/config/plugins/<id>.json`.

### The folders

A folder is only there when it has a file. Each file exports one function as its default.

| In `src/` | A file is | It may also export |
|---|---|---|
| `queries/` | the answer to the query with its name | `forAgents`, `answersFor` |
| `commands/` | what is done for the command with its name | `forAgents`, `answersFor` |
| `listeners/` | what happens when the event with its name is told | `events`, to hear several |
| `jobs/` | something the plugin does by itself | `everySeconds = 30`, or `when = 'start'` or `'stop'`. One is needed |
| `events/` | an event Forge does not know yet. No function | |

- `forAgents = true` lets an agent ask it, through Forge's MCP server in the Claude plugin. Forge's own plugins do this for queries only.
- `answersFor = ['books']` also answers for things of another plugin, `['all']` for everything.

A query, in `src/queries/find-tickets.ts`. Forge knows `find-tickets`, so its input has a type already:

```ts
import type { InputOf } from '@imhalawa/forge-catalog'
import type { Asked } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'

export const forAgents = true

export default async ({ core, input }: Asked<Settings, InputOf<'find-tickets'>>) => { ... }
```

A name Forge does not know says what it is in the same file:

```ts
import { fields, text, type ValueOf } from '@imhalawa/forge-catalog/shapes'
import type { Asked } from '@imhalawa/forge-sdk'

export const about = 'Adds one line.'
export const input = fields({ line: text })
export const output = fields({ line: text })

export default async ({ core, input: { line } }: Asked<object, ValueOf<typeof input>>) => {
  await core.put('lines', new Date().toISOString(), line)
  return { line }
}
```

The build stops, and names the file, at a name nobody knows, a command among the queries, a missing default export, or a job without a moment.

### The manifest

```json
{
  "id": "notes",
  "name": "Notes",
  "version": "1.0.0",
  "description": "Keeps your notes, and shows them on a page.",
  "author": { "name": "Acme", "url": "https://example.com" },
  "icon": "story",
  "uses": { "programs": [], "websites": ["notes.example.com"] },
  "views": [{ "id": "all", "title": "Notes", "icon": "story" }]
}
```

| Field | Says |
|---|---|
| `description`, `author`, `icon` | what it is and who made it. `author.url` may be left out. An icon is a name from `plugins/web/page/src/atoms/node-icon.tsx` |
| `uses` | the programs it starts and the websites it reaches. People see this before they add it. It is what the plugin says, Forge does not enforce it |
| `views` | the pages it adds. Every interface draws them itself |
| `runsIn` | only for a plugin another app runs, such as `"Claude"`. Forge lists it and never starts it |
| `minForgeVersion` | only to work with an older Forge than the one you build with |
| `asks`, `listensTo` | only names that another plugin defines and Forge does not know |

The build adds what the plugin offers, asks, sends and hears to the manifest in the zip, so people see it before they add the plugin. It finds these names in the code, so write a name out, as in `core.request('read-ticket')`, and an event as `{ name: 'ticket-updated' }`. A name written out anywhere counts as used.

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

### The rest of the code

| In `src/` | Holds | May import |
|---|---|---|
| `queries/`, `listeners/`, `jobs/` | see above | `domain`, `adapters`, `store` |
| `commands/` | see above | those, and `queries` |
| `store/` | what the plugin keeps in the core | `domain`, `adapters` |
| `adapters/` | everything outside: programs, websites, files, other plugins | `domain` |
| `domain/` | the things of this plugin and their rules | nothing |
| `settings.ts` | the type of the settings | |

A tool has one adapter. An agent never does the plugin's work for it: the plugin reads the tool itself, and `forAgents` lets the agent ask the plugin.

`bun tools/check-style.ts` refuses an import this table does not allow, and a file called `types`, `utils` or `helpers`. The web page has `pages`, `organisms`, `molecules` and `atoms`, each using only the ones after it, with `hooks`, `core-client` and `domain` below them.

A page is asked with `read-view` at `<plugin>:<view id>`, and answers `{ roots: [{ address, node, children }] }`. Send `view-updated` when its rows change, and open pages read it again.

- A query or command gets `{ address, input, commandId, core, settings, dataFolder }` and returns the value. `undefined` means "I know nothing about this". A command with nothing to say returns `{}`.
- A listener gets the event, then `{ core, settings, dataFolder }`. A job gets only the second.
- To say no, throw `new Problem('refused', 'why, in plain words', { fix, url })`.
- `core` has `request`, `requestMany`, `requestEveryone`, `publish`, `link`, `unlink`, `links`, `commit`, `get`, `list`, `put`, `delete`. The types are in `packages/sdk/src/core-calls.ts` and `core-types.ts`.
- The build loads these files to read what they export, so a file does its work inside its function, never while loading.
- A secret setting arrives as its value, or `undefined` when it was not found.
- Settings the plugin has no use for are not added.
- Standard output belongs to the core. Write to standard error, with `logProblem`.
- `readOldStore` and `readOldConfig` read the old Forge's database and settings. Nothing writes them.
- Extra files go in `assets/` or `skills/`, and are copied into the build. `build.ts`, exporting `build(outputFolder)`, does anything more.

A plugin imports `@imhalawa/forge-sdk` and `@imhalawa/forge-catalog`, and never the core or another plugin.
