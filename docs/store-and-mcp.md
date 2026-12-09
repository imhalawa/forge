# Store and MCP: where forge keeps things

Status: draft for review. Nothing here is built. Builds on `docs/adapters.md`.

## Problem

Forge keeps everything in one kind of place: a JSON file per ticket, written by `scripts/registry.py` under a lock. That served a plan and some lanes. It is a poor fit for what adapters add: facts that change every 30 seconds, events to notify once, a poller lease, and queries such as "which sub-tasks are live". Config and disposable state also share one folder.

## Three kinds of data, three homes

| Kind | Example | Home | If lost |
|---|---|---|---|
| Config: static, yours | `pipelines.json`, adapter settings, poll intervals | JSON in `~/.forge/config/` | You redo it. Back it up. |
| State: removable | runs, tasks, PRs, lanes, adapter facts, events | SQLite `~/.forge/forge.db` | Rebuilt from the tracker, GitHub and TeamCity |
| Code | skills, mod, server | The repo | Reinstall |

The rule: if forge can read it again from the outside world, it goes in the database. If only you know it, it goes in JSON.

## The database

SQLite, WAL mode, one file, standard library only (Python `sqlite3`). One writer: the forge server below.

| Table | Holds | Replaces |
|---|---|---|
| `runs` | ticket key, title, type, tracker URL, delivered_at | `plan.parent`, `trackerUrl` |
| `tasks` | sub-task key, title, tracker status, has_pr | `plan.tasks`, the sub-task half of each PR row |
| `prs` | plan row: id, name, task, repo, base, depends_on, hold, merge_after | `plan.prs` |
| `lanes` | worktree, branch, runner, state, PR number and URL, ready_at | `lanes` |
| `criteria`, `verifies` | what must hold in production, and its result | `plan.done`, `verify` |
| `gaps`, `cleanups` | missing pieces; what is removed | `gaps`, `cleanup` |
| `facts` | per PR URL and adapter: facet JSON, read_at, ok, why | the `signals` atom, and `deploy` |
| `deploys` | per PR URL, track, environment: state, build number and URL, since | `deploy`, `watchers.deploy` |
| `events` | transitions to notify or raise: kind, text, seen | `transitions()` in the pane |
| `leases` | name, owner, until | nothing: new |

A "task" here is a sub-task of the ticket (a unit of work with its own PRs). The implementation tasks of this design are at the end.

`deploys` is a table, not JSON, because the questions are queries: "every sub-task live in production" is one `GROUP BY`. That rule then lives in one place, for the pane and the conductor.

Migration: on first start the server imports each `~/.forge/<KEY>.json` and keeps the file, renamed `<KEY>.json.imported`. The old reader stays one release.

## The forge MCP server

A stdio server the plugin starts, listed in `.claude-plugin/plugin.json` under `mcpServers`. Python, standard library only (a small JSON-RPC loop, no SDK), so it reuses `scripts/registry.py`'s logic (`fill`, `restack_order`, slots) and its 73 tests. Where I see a language choice, the repo already holds that logic in Python; a Node server would copy it.

It does no network calls. Adapters stay in the mod, which polls and writes facts through the server. The server stores, queries and arbitrates. That keeps it small and testable.

| Tool | Who calls it | Does |
|---|---|---|
| `run`, `plan_set`, `lane_patch`, `row_patch`, `merge` | the skills | The `registry.py` commands, one to one, in a transaction. No lock files. |
| `status(key)` | the conductor, the pane | Tasks, PRs, lanes, deploys and what is live, in one reply |
| `facts_put(pr_url, adapter, facet)` | the mod's poller | Stores a facet; adds an event on a transition |
| `events(since)`, `events_seen(ids)` | the mod | What to notify, once |
| `lease(name, owner, ttl)` | the mod | One session polls at a time. Without it, every open session polls the same PRs. |
| `refresh(key)` | the Refresh button | Marks the run stale so the lease holder polls now |

Three effects:
1. The `.lock` files and the "merge deploy" JSON-on-stdin commands go away. The skills call tools.
2. The conductor reads the same `status` the pane draws. No second status file, so `<KEY>.status.json` in `adapters.md` is dropped.
3. The mod calls it with `$.mcp.call`. The engine already holds the connection. I have not verified the server name the engine lists for a plugin's own server. That is the first check.

`forge_report` stays a mod tool: it feeds the pane's cards, not the store.

## Folders

```
~/.forge/
├── config/                 JSON, yours: pipelines.json, settings.json
└── forge.db                state, removable (WAL files beside it)

forge (repo)
├── server/                 the MCP server: main.py, schema.sql, tools.py, import_json.py, tests/
├── scripts/                the Python hooks that stay: detect_rule, route, resume, keys
├── hooks/                  adapters/ state/ views/ kit/
└── skills/  evals/  docs/
```

`scripts/registry.py` moves into `server/` as the store's logic and keeps its CLI as a thin shim for one release, for skills not yet moved.

`settings.json` holds what is static and yours but is not a pipeline map: which adapters are on, poll intervals, the environment names. Defaults are in code, so the file is optional.

## Tasks

Each task ends with its tests green and is its own PR.

| # | Task | Test that proves it |
|---|---|---|
| 0 | Done: split `hooks/lens` into `adapters`, `state`, `views`; config folder | 178 plugin tests, 73 Python tests |
| 1 | Check the server name `$.mcp.call` needs; stub server answering `status` | A mod test with a fake `$.mcp` |
| 2 | Schema, import from JSON, `status` and the `registry.py` commands as tools | Import of PROJ-10320's real file gives the same `status` as the file |
| 3 | `lease`, `events`, `facts_put`, `refresh` | Two owners: one gets the lease; an expired lease moves |
| 4 | Adapter contract, GitHub adapter behind it, writing through `facts_put` | Existing pane tests unchanged |
| 5 | TeamCity adapter: rule, mapping, fixtures from the real server | One test per state: ran before merge, failed, squash, two tracks |
| 6 | Pane: per-PR deploy line; remove the Deploy section | Terminal and desktop view tests |
| 7 | Skills call tools; remove the watcher and `merge deploy`; update `design.md` | Evals for `deploy` and `forge` |

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| SQLite over JSON files | Transactions, queries, one writer, no locks | You can't read or edit state by hand; use `sqlite3` or a `forge dump` tool |
| A server process | One door for the pane, skills and conductor | A process to start and fail; if it is down, forge has no state. The pane says so once. |
| Python, stdlib | No install step, reuses tested logic | A second language beside the TypeScript mod; the types are written twice |
| Adapters in the mod | The server stays offline and simple | Polling stops when no session is open. Same as today for GitHub. |

## Open decisions

| Decision | Recommendation |
|---|---|
| Server language | Python, stdlib |
| Poller location | The mod, with the lease. Move it into the server only if you want polling with no session open. |
| Old JSON files | Keep as `.imported` for one release, then delete |

## Rulings made while building

- The registry stays one JSON document per run inside the store; `scripts/registry.py` stays where it is and is now a CLI shim over the store, so every skill command works unchanged.
- The mod polls the adapters and holds a 90 s lease named `poll`; the server makes no network calls.
- Each PR carries its own deploy line and note. There is no pane-wide deploy chip.
- Forge never writes discovered environments back to `pipelines.json`; the user maps them.
