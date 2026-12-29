# Make a plugin

`bun run create-plugin notes` creates a working plugin. You define the input and output; the file's folder and name define the rest.

```
plugins/notes/
  manifest.json              plugin metadata
  settings.schema.json       user settings, optional
  GLOSSARY.md                the plugin's terms
  src/queries/read-notes.ts
  src/commands/add-to-notes.ts
  src/listeners/ticket-updated.ts
  src/jobs/refresh-notes.ts
```

You write no main file and register nothing: the build generates both. User settings are not stored in the plugin but in `~/.forge/config/plugins/<id>.json`.

## The folders

Create a folder only when it has files. Each file exports one function as its default.

| In `src/` | A file is | It may also export |
|---|---|---|
| `queries/` | handles the query of the same name | `forAgents`, `answersFor` |
| `commands/` | runs the command of the same name | `forAgents`, `answersFor` |
| `listeners/` | handles the event of the same name | `events`, to hear several |
| `jobs/` | a background job | `everySeconds = 30`, or `when = 'start'` or `'stop'`. One is needed |
| `events/` | declares an event this plugin publishes; no function | |

- `forAgents = true` lets an agent ask it, through Forge's MCP server in the Claude plugin. It also works on commands, for work an agent does itself, such as committing what you approved.
- `answersFor = ['books']` also answers for things of another plugin, `['all']` for everything.

Each query, command and event says in its own file what it is, what goes in and what comes out. It is not described anywhere else. `src/commands/add-to-notes.ts`:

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
- `timeoutSeconds` sets the timeout. Default: 10 seconds, 60 for a command.
- An event is a file in `src/events/` with `about` and `output`, and nothing else.
- Two plugins may offer the same name, such as `read-change` from GitHub and from another host. Forge validates each response against that plugin's own definition, so validate data from another plugin before using it.

The build stops, and names the file, when `about` or the default export is missing, a job does not say when it runs, or an event is published that the plugin does not describe.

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
    "views": [{ "id": "all", "title": "Notes", "icon": "story", "rows": "list-notes", "where": "page" }],
    "announce": ["note-added"]
  }
}
```

| Field | Meaning |
|---|---|
| `description`, `author`, `icon` | description, author and icon of the plugin. `author.url` is optional. An icon is a name from `packages/web/page/src/atoms/node-icon.tsx` |
| `uses` | programs it runs and websites it calls. Shown before install. Forge does not enforce it |
| `contributes` | what the plugin adds to the web page, such as ribbon items, views and actions |
| `runsIn` | set only for a plugin run by another app, such as `"Claude"`. Forge lists it but does not start it |
| `minForgeVersion` | oldest Forge version supported. Defaults to the version you build with |
| `asks`, `listensTo` | names from other plugins that the build cannot detect in code, such as those a web page requests |

The build adds the names the plugin offers, requests, publishes and listens to into the manifest in the zip, so people see them before they install it. Write names as string literals, such as `core.request('read-ticket')`, and an event as `{ name: 'ticket-updated', address, data }`.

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

## What a plugin adds to the page

A plugin says what it adds under `contributes` in its manifest, and answers with data. The page draws it. A plugin draws no pane, toolbar or resizer of its own.

| Key | Adds | Fields |
|---|---|---|
| `ribbon` | an item in the left ribbon | `id`, `title`, `icon`, `left` (container) or `page` (view), `badge` (count query), `order` |
| `containers` | a set of sections in a side pane | `id`, `title`, `icon`, `where`: `left` or `right`, `order` |
| `views` | rows, or your own module, somewhere on the page | `id`, `title`, `icon`, `rows` (query) or `module` (`page/<name>.js`), `style` (`page/<name>.css`), `in` (container) or `where`: `bottom` or `page`, `pages`, `actions`, `menu`, `order`; a page view also `route`, `opens`, `accepts` (query), `hides`, `tabbed`; a right pane section also `opens`, `accepts` |
| `widgets` | a frame on Home | `id`, `title`, `icon`, `size`: `1` or `2` columns, `rows` (query) or `module` (`page/<name>.js`), `style` (`page/<name>.css`), `order` |
| `empty` | what a section shows without rows | `view`, `text`, `actions`, each `as`: `link` or `button` |
| `quickActions` | buttons on top of a container | `container`, `title`, `icon` and what it runs |
| `topActions` | icon buttons in the top bar | `title`, `icon` and what it runs |
| `status` | an item in the status bar | `id`, `query` (count), `view` to reveal when pressed, `icon` |
| `newWork` | a way to start work, in the switcher | `command`, `title`, `hint`, `yes` |
| `needsYou` | rows under Needs your action, on Home and in the status bar | the name of a query |
| `search` | rows and a tab in the switcher | `query`, `title`, `icon` |
| `sessions` | what the page knows about agent sessions: their facts and sub-agents | `facts`, `agents`: query names |
| `announce` | events the page shows when they have text, and refreshes on | names of events this plugin sends |
| `refreshOn` | events without text the page asks its queries again on | names of events this plugin sends |

What runs is `{ "command": "add-note" }` or `{ "address": "notes:1" }`. `actions` of a view are icon buttons in its header, `menu` entries end its menu, and both say a `title` and what runs.

A bare name such as `side` means one of your own. `jira:side` means another plugin's. `pages` also takes the words `review` and `plugins`. Home is `home:home`.

A view's `module` draws its page with React, and may import `@imhalawa/forge-web/ui` for what every page shares: its buttons, notices, hooks and the `Shell` it is given. `plugins/review` owns its page this way.

A section of the right pane that `opens` an address is shown when you ask to talk to that address: `plugins/claude` owns the chat this way. A container with one such section fills the pane, and the section draws its header with `shell.Head`. `shell.useActive()` tells what is open, `shell.reveal(view)` shows a view, and `shell.useSlim(true)` narrows the pane while it has nothing to show.

| A query | Is asked at | Answers |
|---|---|---|
| `rows` of a view | `<plugin>:<view id>`, with `{ address }` of what is open | `{ roots: [{ address, node, children }] }` |
| `badge`, `status` | `<plugin>:<item id>` | `{ amount, text }`, `text` may be left out |
| `needsYou` | `<plugin>:needs-you` | `{ needs: [{ id, address, title, why, href, actions }] }`, `id`, `why`, `href` and `actions` optional |
| `search.query`, with `{ text }`, empty when the switcher opens | `<plugin>:search` | `{ roots }`: a `state` shows a standing, a `#/` `url` is opened |
| `sessions.facts` | each agent session address | `{ state, since, note, title, folder, partOf }` |
| `sessions.agents` | each session that has not stopped | `{ agents: [{ address, title, partOf, state, since, kind, note }] }` |

A `node` has a `label`, and may have `note`, `state`, `url`, `counts`, `people`, `rows` and `actions`. An action is `{ label, command }`, which may add `input` and `confirm`, or `{ label, open }` with an address to open.

A command that a button runs is asked at the address that is open, so it says `answersFor` for whose addresses it takes, mostly `['all']`. A button runs the command of the plugin that declares it, even when the address's own plugin has one of the same name.

Call `core.changed(address)` when what a query answers changes, and open pages ask it again.

An event is shown only when `contributes.announce` names it and its data has `text`. `show` lists `activity`, `toast` and `news`, and is `['activity']` when left out. `kind: 'question'` marks a question among the notifications. Each event declares these fields in its own `output`.

An input field with a `title` shows in a new work form, with its `description` under it. `format: 'multiline'` makes it a long field.

## The rest of the code

| In `src/` | Holds | May import |
|---|---|---|
| `queries/`, `listeners/`, `jobs/` | query, listener and job handlers | `domain`, `adapters`, `store` |
| `commands/` | command handlers | those, and `queries` |
| `store/` | data the plugin stores in the core | `domain`, `adapters` |
| `adapters/` | external access: programs, websites, files, other plugins | `domain` |
| `domain/` | domain types and rules | nothing |
| `settings.ts` | the type of the settings | |

Each tool has one adapter. An agent never does the plugin's work: the plugin reads the tool itself, and `forAgents` lets the agent ask the plugin.

A command gets `forAgents` when it is an agent's own work: saving progress, preparing a worktree, committing what you approved. Merging, starting a deploy, approving a review and moving a ticket can only be done by you. `packages/core/test/shipped-plugins.spec.ts` lists the commands an agent may use.

`bun tools/check-style.ts` rejects imports not in this table, and a file called `types`, `utils` or `helpers`. For shipped plugins `bun run check` also runs `tools/check-boundaries.ts`: the web page names no plugin, query, command or event of a plugin, and a plugin's page keeps the stylesheet rules, draws no sidebar, toolbar or divider of its own, and imports only `@imhalawa/forge-web/ui` from the web.

In `packages/web` (part of Forge, not a plugin), `pages`, `organisms`, `molecules` and `atoms` may import only the ones after them, with `hooks`, `core-client` and `domain` below them.

- A query or command gets `{ address, input, commandId, core, settings, dataFolder }` and returns the value. `undefined` means "no data for this address". A command with no result returns `{}`.
- A listener gets the event, then `{ core, settings, dataFolder }`. A job gets only the second.
- To refuse a request, throw `new Problem('refused', 'why, in plain words', { fix, url })`.
- `core` has `request`, `requestMany`, `requestEveryone`, `publish`, `link`, `unlink`, `links`, `commit`, `get`, `list`, `put`, `delete`. The types are in `packages/sdk/src/core-calls.ts` and `core-types.ts`.
- The build loads these files to read what they export, so a file does its work inside its function, never while loading.
- A secret setting is passed as its value, or `undefined` if not found.
- Do not add settings the plugin does not use.
- Do not write to standard output; the core uses it. Log to standard error with `logProblem`.
- Extra files go in `assets/`, and are copied into the build. For extra build steps, add `build.ts` exporting `build(outputFolder)`.

A plugin imports `@imhalawa/forge-sdk`, and never the core or another plugin.

## Terms

- **Address:** `<plugin id>:<anything>`, such as `notes:42`. The part before the first `:` names the owning plugin.
- **Link:** `{ from, name, to }` between two addresses. Names look like `work.contains`.
- **Query:** a named read request, such as `read-ticket`. Safe to repeat.
- **Command:** changes something, such as `merge-change`. It needs a `commandId` created by the caller, and the same id is never done twice. `unknown-outcome` means it stopped midway: look at the real state first.
- **Event:** something that happened. Stored, then delivered at least once.
- A breaking change to a query, command or event gets a new name.

Links in use: `work.contains` (story to sub-task), `work.waits-on`, `work.delivers` (ticket to pull request), `work.built-in` (ticket to working folder), `change.built-in` (pull request to working folder), `change.built-on` (pull request to its base), `deploy.runs` (pull request to deploy), `deploy.not-needed` (pull request to itself: nothing to deploy), `agent.works-on` (session to working folder), `agent.follows` (session to ticket), `agent.part-of` (session to the session it is part of), `delivery.has-part` (run to part).
