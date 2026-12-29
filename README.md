# forge

[![Tests](https://github.com/imhalawa/forge/actions/workflows/tests.yml/badge.svg)](https://github.com/imhalawa/forge/actions/workflows/tests.yml)

forge connects the tools you build software with. A small core links a ticket to its pull requests, their deploys, the folders and the agents that work on them, and shows it all as one tree. Everything that knows a tool is a plugin, so you add what you use and leave out the rest. A plugin describes its own data. The core only passes it on.

The core owns the links between things, never the things themselves: a ticket stays in Jira, a pull request stays on GitHub.

## Plugins

| Plugin | Does |
|---|---|
| `jira` | reads your tickets, and moves or creates one when you say so |
| `github` | follows pull requests with their checks and reviews, and merges one when you say so |
| `teamcity` | shows how far a merged change has come through your environments |
| `git` | shows working folders, and commits what you approved |
| `review` | your review of a change before it is committed |
| `delivery` | remembers which part of a ticket became which pull request, and what comes next |
| `tests` | keeps the last test results of each folder |
| `datadog` | reads metrics, and checks them against the limits you set |
| `rules` | gives an agent your own coding rules for the file it is changing |
| `claude` | starts and follows Claude Code sessions, and lets them ask forge through MCP |
| `claude-mod` | the tree in a pane beside the chat in Claude Code |
| `tree` | draws everything that is linked as one tree |

## Start

You need [Bun](https://bun.sh) 1.3.14 or newer, on macOS or Linux. The `github` plugin uses [`gh`](https://cli.github.com), signed in with `gh auth login`.

```bash
git clone https://github.com/imhalawa/forge.git
cd forge
bun run start
```

It installs, builds every plugin and the page, starts the core and prints the address of the web page. Settings are on its Plugins page.

The web page is a part of Forge, in `packages/web`, not a plugin.

| Command | Does |
|---|---|
| `bun run start` | starts forge, or prints the address when it already runs |
| `bun run stop` | stops it |
| `bun run create-plugin <id>` | makes a new plugin that works |
| `bun run build-claude` | builds the two Claude Code parts into `dist/` |
| `bun run check` | types, style, layout and tests |

To see the pane and let sessions talk to forge, build the Claude parts and install them once:

```bash
bun run build-claude
claude plugin marketplace add "$PWD"
claude plugin install forge-session@forge
claude plugin install forge-mod@forge
```

Run `bun run build-claude` again after an update, and start a new session.

## First settings

Fill these in on the Plugins page. `github` needs nothing but `gh`.

| Plugin | Needs |
|---|---|
| `jira` | the site, your email and an API token |
| `teamcity` | your servers with a token each, and which pipeline deploys which repository |
| `datadog` | an API key and an application key |

Everything forge keeps is in `~/.forge`: `core.db`, `config/` for your settings, `data/` for each plugin, and `core/logs/`.

## Your own skills, hooks and rules

Forge brings none. They are yours, so they live in `~/.forge`, and an update of forge never changes them.

| Folder | Holds |
|---|---|
| `~/.forge/claude/skills/<name>/SKILL.md` | your [skills](https://code.claude.com/docs/en/skills) for Claude Code |
| `~/.forge/claude/hooks/hooks.json` | your [hooks](https://code.claude.com/docs/en/hooks) for Claude Code |
| `~/.forge/rules/**/*.md` | your coding rules. An agent gets a rule just before it changes a file that the rule is for |

`bun run build-claude` makes `~/.forge/claude` when it is not there. Install it once, and every session has what you put in it:

```
/plugin marketplace add ~/.forge/claude
/plugin install my-forge@my-forge
```

Claude Code reads the folder where it is. After a change, type `/reload-plugins`.

A rule names its files at the top, and counts for every file without that:

```md
---
paths:
  - '**/*.py'
---
Every function has type hints.
```

## Where things are

| Folder | Holds |
|---|---|
| `packages/core` | the core: links, queries, commands, events and the plugins it runs |
| `packages/sdk` | what a plugin or client imports |
| `packages/plugin-builder` | builds a plugin |
| `packages/veneer` | the component kit of the pane |
| `plugins/<id>` | one plugin each, a project of its own |
| `test` | starts the whole of forge and uses it |

- [Make a plugin](plugins/README.md)
- [The words forge uses](GLOSSARY-MAP.md)

## Not there yet

- The `/forge` workflow, which takes a ticket from plan to clean-up, is not a plugin yet. It is in the older version.
- The pane has no cards and no review in the terminal.

## The older version

Forge as one Claude Code plugin, with `/forge`, is on the [`legacy`](https://github.com/imhalawa/forge/tree/legacy) branch:

```
/plugin marketplace add https://github.com/imhalawa/forge.git#legacy
/plugin install forge@forge
```

Both can be used on one computer. They share the folder `~/.forge` but none of its files, so this version starts empty and never touches what the older one keeps.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
