# Make a plugin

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

## The folders

A folder is only there when it has a file. Each file exports one function as its default.

| In `src/` | A file is | It may also export |
|---|---|---|
| `queries/` | the answer to the query with its name | `forAgents`, `answersFor` |
| `commands/` | what is done for the command with its name | `forAgents`, `answersFor` |
| `listeners/` | what happens when the event with its name is told | `events`, to hear several |
| `jobs/` | something the plugin does by itself | `everySeconds = 30`, or `when = 'start'` or `'stop'`. One is needed |
| `events/` | an event this plugin sends. No function | |

- `forAgents = true` lets an agent ask it, through Forge's MCP server in the Claude plugin. Forge's own plugins do this for queries only.
- `answersFor = ['books']` also answers for things of another plugin, `['all']` for everything.

Each query, command and event says in its own file what it is, what goes in and what comes out. Nobody else describes it. `src/commands/add-to-notes.ts`:

```ts
import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

export const about = 'Adds one line.'
export const input = fields({ line: text })
export const output = fields({ line: text })

type Input = ValueOf<typeof input>

export default async ({ core, input: { line } }: Asked<object, Input>) => {
  await core.put('lines', new Date().toISOString(), line)
  return { line }
}
```

- The first list in `fields` is required, the second may be left out.
- `timeoutSeconds` gives it longer than 10 seconds, or 60 for a command.
- An event is a file in `src/events/` with `about` and `output`, and nothing else.
- Two plugins may offer the same name, such as `read-change` from GitHub and from another host. Each describes its own, and Forge checks an answer against the plugin that gave it. So check what you read from another plugin before you rely on it.

The build stops, and names the file, when `about` or the default export is missing, a job has no moment, or an event is sent that the plugin does not describe.

## The manifest

```json
{
  "id": "notes",
  "name": "Notes",
  "version": "1.0.0",
  "description": "Keeps your notes, and shows them on a page.",
  "author": { "name": "Acme", "url": "https://example.com" },
  "icon": "story",
  "uses": { "programs": [], "websites": ["notes.example.com"] },
  "contributes": {
    "ribbon": [{ "id": "notes", "title": "Notes", "icon": "story", "page": "all" }],
    "views": [{ "id": "all", "title": "Notes", "icon": "story", "rows": "list-notes", "where": "page" }]
  }
}
```

| Field | Says |
|---|---|
| `description`, `author`, `icon` | what it is and who made it. `author.url` may be left out. An icon is a name from `packages/web/page/src/atoms/node-icon.tsx` |
| `uses` | the programs it starts and the websites it reaches. People see this before they add it. It is what the plugin says, Forge does not enforce it |
| `contributes` | what it adds to the page. The page draws it |
| `runsIn` | only for a plugin another app runs, such as `"Claude"`. Forge lists it and never starts it |
| `minForgeVersion` | only to work with an older Forge than the one you build with |
| `asks`, `listensTo` | only names of other plugins that the build cannot find in the code, such as those a page asks |

The build adds what the plugin offers, asks, sends and hears to the manifest in the zip, so people see it before they add the plugin. It finds these names in the code, so write a name out, as in `core.request('read-ticket')`, and an event as `{ name: 'ticket-updated', address, data }`.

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

## The rest of the code

| In `src/` | Holds | May import |
|---|---|---|
| `queries/`, `listeners/`, `jobs/` | see above | `domain`, `adapters`, `store` |
| `commands/` | see above | those, and `queries` |
| `store/` | what the plugin keeps in the core | `domain`, `adapters` |
| `adapters/` | everything outside: programs, websites, files, other plugins | `domain` |
| `domain/` | the things of this plugin and their rules | nothing |
| `settings.ts` | the type of the settings | |

A tool has one adapter. An agent never does the plugin's work for it: the plugin reads the tool itself, and `forAgents` lets the agent ask the plugin.

A command gets `forAgents` when it is an agent's own work: saving progress, preparing a worktree, committing what you approved. Merging, starting a deploy, approving a review and moving a ticket stay buttons that only you press. `packages/core/test/shipped-plugins.spec.ts` lists the commands an agent may use.

`bun tools/check-style.ts` refuses an import this table does not allow, and a file called `types`, `utils` or `helpers`. The web page, a package in `packages/web` and not a plugin, has `pages`, `organisms`, `molecules` and `atoms`, each using only the ones after it, with `hooks`, `core-client` and `domain` below them.

The `rows` query of a view is asked at `<plugin>:<view id>`, and answers `{ roots: [{ address, node, children }] }`. Call `core.changed(address)` when its rows change, and open pages read it again.

- A query or command gets `{ address, input, commandId, core, settings, dataFolder }` and returns the value. `undefined` means "I know nothing about this". A command with nothing to say returns `{}`.
- A listener gets the event, then `{ core, settings, dataFolder }`. A job gets only the second.
- To say no, throw `new Problem('refused', 'why, in plain words', { fix, url })`.
- `core` has `request`, `requestMany`, `requestEveryone`, `publish`, `link`, `unlink`, `links`, `commit`, `get`, `list`, `put`, `delete`. The types are in `packages/sdk/src/core-calls.ts` and `core-types.ts`.
- The build loads these files to read what they export, so a file does its work inside its function, never while loading.
- A secret setting arrives as its value, or `undefined` when it was not found.
- Settings the plugin has no use for are not added.
- Standard output belongs to the core. Write to standard error, with `logProblem`.
- Extra files go in `assets/`, and are copied into the build. `build.ts`, exporting `build(outputFolder)`, does anything more.

A plugin imports `@imhalawa/forge-sdk`, and never the core or another plugin.

## The words

- **Address:** `<plugin id>:<anything>`, such as `notes:42`. The part before the first `:` is the plugin that answers for it.
- **Link:** `{ from, name, to }` between two addresses. Names look like `work.contains`.
- **Query:** a question by a plain name, such as `read-ticket`. Safe to repeat.
- **Command:** changes something, such as `merge-change`. It needs a `commandId` made by the asker, and the same id is never done twice. `unknown-outcome` means it stopped midway: look at the real state first.
- **Event:** something that happened. Stored, then delivered. A listener may see one twice.
- A breaking change to a query, command or event gets a new name.

Links in use: `work.contains` (story to sub-task), `work.waits-on`, `work.delivers` (ticket to pull request), `work.built-in` (ticket to working folder), `change.built-in` (pull request to working folder), `change.built-on` (pull request to its base), `deploy.runs` (pull request to deploy), `agent.works-on` (session to working folder), `agent.follows` (session to ticket), `agent.part-of` (session to the session it is part of), `delivery.has-part` (run to part).
