# Forge core and plugins

Forge is a small core that connects plugins. The core knows addresses, links, contracts, requests and events. It names no tool, and it never reads what a plugin means.

This runs beside the Forge in `src/`, which stays the active one. It has its own database (`~/.forge/core.db`) and socket (`~/.forge/core.sock`), and only reads the old store.

| Folder | Holds |
|---|---|
| `packages/core` | the core |
| `packages/sdk` | what a plugin or client imports |
| `packages/contracts` | the named agreements between plugins |
| `plugins/<id>` | one plugin each |

```
bun tools/start-forge.ts                     builds every plugin, starts the core, prints the web address
bun tools/build-plugins.ts [id...]           builds into dist/plugins
bun tools/check-packages.ts [folder...]      types, style and tests
```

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
- **Contract:** `area.name@1`. A `read` is safe to repeat, an `action` changes something, an `event` is sent.
- **Action:** needs an `actionId` made by the asker. The same id is never done twice. `unknown-outcome` means it stopped midway: look at the real state first.
- **Event:** stored, then delivered. A listener may see one twice.

Links in use: `work.contains` (story to sub-task), `work.waits-on`, `work.delivers` (ticket to pull request), `change.built-in` (pull request to working folder), `change.built-on` (pull request to its base), `deploy.runs` (pull request to deploy), `agent.works-on` (session to working folder), `agent.follows` (session to ticket), `delivery.has-part` (run to part).

## A plugin

`plugins/<id>/forge.json`:

```json
{
  "id": "notes",
  "name": "Notes",
  "version": "1.0.0",
  "protocol": 1,
  "description": "Keeps your notes, and shows them on a page.",
  "author": { "name": "Acme", "url": "https://example.com" },
  "icon": "story",
  "minForgeVersion": "1.1.0",
  "uses": { "programs": [], "websites": ["notes.example.com"] },
  "run": ["bun", "main.js"],
  "views": [{ "id": "all", "title": "Notes", "icon": "story" }],
  "offers": ["tree.node@1", "view.read@1"],
  "sends": ["view.changed@1"],
  "agentTools": ["view.read@1"],
  "settings": {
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
}
```

| Field | Says |
|---|---|
| `description`, `author`, `icon` | what it is and who made it. `author.url` may be left out. An icon is a name from `plugins/web/page/src/atoms/node-icon.tsx` |
| `minForgeVersion` | the oldest Forge it works with |
| `uses` | the programs it starts and the websites it reaches. People see this before they add it. It is what the plugin says, Forge does not enforce it |
| `run` or `runsIn` | the command that starts it, or the app that runs it, such as `"Claude"`. A plugin with `runsIn` is listed and never started |
| `offers`, `asks`, `sends`, `bridges` | the contracts it answers, asks, and tells |
| `views` | the pages it adds. Every interface draws them itself |
| `agentTools` | what an agent may ask, out of its own `offers`. Forge's own plugins list only reads |
| `settings` | what the user can set. Each needs a `title` and a `description`. Mark a secret with `"secret": true` |

A field Forge does not know is refused, so a spelling mistake shows at once.

A page is asked with `view.read@1` at `<plugin>:<view id>`, and answers `{ roots: [{ address, node, children }] }`. Send `view.changed@1` when its rows change, and open pages read it again:

```ts
plugin.offer('view.read@1', async ({ address, core }) => {
  if (address !== 'notes:all') return undefined
  const notes = await core.list<Note>('notes')
  return { roots: notes.map(note => ({ address: note.key, node: toNode(note.value) })) }
})
```

`plugins/<id>/src/main.ts`:

```ts
import { Plugin } from '../../../packages/sdk/src'
import { toNode } from './node'
import type { Note, Settings } from './types'

const plugin = new Plugin<Settings>('notes', '1.0.0')

plugin
  .offer('tree.node@1', async ({ address, core }) => {
    const note = await core.get<Note>('notes', address)
    return note ? toNode(note.value) : undefined
  })
  .every(30, ({ core, settings }) => refresh(core, settings))
  .start()
```

- An answer gets `{ address, input, actionId, core, settings, dataFolder }`. It returns the value. `undefined` means "I know nothing about this". An action with nothing to say returns `{}`.
- To say no, throw `new Problem('refused', 'why, in plain words', { fix, url })`.
- `core` has `request`, `requestMany`, `requestEveryone`, `publish`, `link`, `unlink`, `links`, `commit`, `get`, `list`, `put`, `delete`. The types are in `packages/sdk/src/core-calls.ts` and `core-types.ts`.
- A secret setting arrives as its value, or `undefined` when it was not found.
- `"bridges": { "tree.node@1": ["books"] }` answers for another plugin's addresses, when that plugin does not. `["*"]` answers for any address.
- Settings the plugin has no use for are not added.
- Standard output belongs to the core. Write to standard error, with `logProblem`.
- `readOldStore` and `readOldConfig` read the old Forge's database and settings. Nothing writes them.
- Extra files go in `assets/` or `skills/`, and are copied into the build. `build.ts`, exporting `build(outputFolder)`, does anything more.

A plugin imports `packages/sdk`, and never the core or another plugin.
