# Forge

[![Tests](https://github.com/imhalawa/forge/actions/workflows/tests.yml/badge.svg)](https://github.com/imhalawa/forge/actions/workflows/tests.yml)

Forge connects your development tools. A small core links each ticket to its pull requests, deploys, working folders and agents, and shows them as one tree. Each tool integration is a plugin, and you can disable the ones you do not use. A plugin describes its own data, and the core passes it on.

Tickets stay in Jira and pull requests stay on GitHub. The core stores the links between them.

## Plugins

| Plugin | What it does |
|---|---|
| `jira` | reads your tickets; you or an agent can create one, and only you can change or move it |
| `github` | shows pull requests with checks and reviews; you or an agent can open one, and only you can merge it |
| `teamcity` | shows which environments a merged change is deployed to, and starts the next deploy when you ask |
| `git` | shows your working folders and commits what you approved |
| `review` | lets you review changes before commit |
| `delivery` | tracks which part of a ticket became which pull request, and the next action |
| `tests` | keeps the latest test results of each working folder |
| `datadog` | reads metrics, and checks them against the limits you set |
| `rules` | gives an agent your coding rules for the file it is changing |
| `claude` | starts and tracks Claude Code sessions, and gives them Forge tools over MCP |
| `claude-mod` | shows the tree in a pane beside the Claude Code chat |
| `tree` | shows all linked items as one tree |

## Get started

You need [Bun](https://bun.sh) 1.3.14 or newer, on macOS or Linux. The `github` plugin uses [`gh`](https://cli.github.com), signed in with `gh auth login`.

```bash
git clone https://github.com/imhalawa/forge.git
cd forge
bun run start
```

It installs the packages, builds every plugin and the web page, starts the core and prints the web page URL. Change settings on the Plugins page.

The web app is part of Forge (`packages/web`), not a plugin.

| Command | What it does |
|---|---|
| `bun run start` | starts Forge, or prints the address when it already runs |
| `bun run stop` | stops it |
| `bun run create-plugin <id>` | creates a working example plugin |
| `bun run build-claude` | builds the two Claude Code plugins into `dist/` |
| `bun run check` | runs type, style, layout and test checks |

To use the Forge pane and connect sessions to Forge, build the Claude Code plugins and install them once:

```bash
bun run build-claude
claude plugin marketplace add "$PWD"
claude plugin install forge-session@forge
claude plugin install forge-mod@forge
```

Run `bun run build-claude` again after an update, and start a new session.

## Required settings

Set these on the Plugins page. `github` only needs `gh`.

| Plugin | Needs |
|---|---|
| `jira` | the site, your email and an API token |
| `teamcity` | your servers with a token each, and which pipeline deploys which repository |
| `datadog` | an API key and an application key |

Forge stores its data in `~/.forge`: `core.db`, `config/` for your settings, `data/` for each plugin, and `core/logs/`.

## Your own skills, hooks and rules

Forge ships without any. They live in `~/.forge`, and updating Forge does not change them.

| Folder | Contains |
|---|---|
| `~/.forge/claude/skills/<name>/SKILL.md` | your [skills](https://code.claude.com/docs/en/skills) for Claude Code |
| `~/.forge/claude/hooks/hooks.json` | your [hooks](https://code.claude.com/docs/en/hooks) for Claude Code |
| `~/.forge/rules/**/*.md` | your coding rules. An agent receives a rule before it changes a matching file |

`bun run build-claude` creates `~/.forge/claude` if it does not exist. Install it once to load its contents in every session:

```
/plugin marketplace add ~/.forge/claude
/plugin install my-forge@my-forge
```

Claude Code reads the folder in place. After a change, run `/reload-plugins`.

List matching files at the top of a rule. A rule without that list applies to every file:

```md
---
paths:
  - '**/*.py'
---
Every function has type hints.
```

## Repository layout

| Folder | Contains |
|---|---|
| `packages/core` | the core: links, queries, commands, events and plugin processes |
| `packages/sdk` | what a plugin or client imports |
| `packages/plugin-builder` | builds a plugin |
| `packages/veneer` | UI components for the Forge pane (copy of Veneer) |
| `plugins/<id>` | one folder per plugin, each its own package |
| `test` | end-to-end tests |

- [Make a plugin](plugins/README.md)
- [Glossary](GLOSSARY-MAP.md)

## Not yet supported

- The `/forge` workflow, from planning to cleanup, is not yet a plugin. It is only on the legacy branch.
- The pane has no cards and no review in the terminal.

## Legacy version

Forge as one Claude Code plugin, with `/forge`, is on the [`legacy`](https://github.com/imhalawa/forge/tree/legacy) branch:

```
/plugin marketplace add https://github.com/imhalawa/forge.git#legacy
/plugin install forge@forge
```

Both versions can run on one computer. Both use `~/.forge` but no shared files, so this version starts with no data.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
