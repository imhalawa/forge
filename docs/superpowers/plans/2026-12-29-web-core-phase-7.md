# Web as Core, Phase 7: Enforce the Plugin Boundaries

Parent: `2026-12-29-web-core-workbench.md`, "Phase 7".

**Goal:** `bun run check` fails when the web names a plugin, or a shipped plugin's page breaks the layout rules.

## What the web still names, and what replaces it

| Today | Becomes |
|---|---|
| `use-sessions.ts` asks `read-session` and `read-session-agents` | `contributes.sessions: { facts, agents? }`; `claude` declares it |
| `told-events.ts` lists eight plugin events | only Forge's own four; the rest come from `announce` and `refreshOn` |
| `run-updated` reaches the page through that list | `contributes.refreshOn` in `delivery`; it has no words, so it is not announced |
| "Switch on Claude Code or Jira" in the switcher | the same sentence without names |
| `name="Home"` in the ribbon | the title of the contributed home view |

`useSessions` stays in `packages/web`: `tree` and `claude` use it, and the switcher's Agents group and the bell need it.

## The check

`tools/check-boundaries.ts`, a step of `tools/check.ts`, run on the whole repository.

In `packages/web/src` and `packages/web/page/src`, reading string literals and JSX text, it fails on:
- a query, command or event name of a plugin, from `plugins/*/src/{queries,commands,events}`, except `read-tree` and
  `read-tree-node`, which the shell's row pages ask;
- an address that starts with `<plugin id>:`;
- a plugin's name from its manifest.

Bare ids are not matched: `git`, `tree` and `home` are ordinary words.

In `plugins/*/page`, it fails on:
- `role="separator"`, `"toolbar"` or `"complementary"`, and `<aside>`, `<hr>`, `<Toolbar>` and `<Divider>`, which
  render them;
- an import of `@imhalawa/forge-web` other than `/ui`, or a relative import that leaves the plugin's folder;
- a stylesheet that `stylesheetProblems` of the core refuses, the same rules as on add.

## Tasks

- [ ] `contributes.sessions`: type, schema, offered-query check, `claude` manifest, add dialog, README; the shell asks
  the named queries.
- [ ] Plugin events out of `told-events.ts`; `contributes.refreshOn` for `run-updated`.
- [ ] Switcher sentence and ribbon Home label.
- [ ] `check-boundaries.ts` with `packages/core/test/boundaries.spec.ts`, added to `check.ts`; one real violation of
  each kind is shown to fail it.
- [ ] `bun run check`, then a private Forge: switcher Agents group, stopped agents, chat from the bell, Tasks list.
