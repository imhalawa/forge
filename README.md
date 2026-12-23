# forge

[![Tests](https://github.com/imhalawa/forge/actions/workflows/tests.yml/badge.svg)](https://github.com/imhalawa/forge/actions/workflows/tests.yml)

forge connects the tools you build software with. A small core links a ticket to its pull requests, their deploys, the folders and the agents that work on them, and shows it all as one tree. Everything that knows a tool is a plugin, so you add what you use and leave out the rest.

The core owns the links between things, never the things themselves: a ticket stays in Jira, a pull request stays on GitHub.

## Plugins

| Plugin | Does |
|---|---|
| `jira` | reads your tickets, and moves or creates one when you say so |
| `github` | follows pull requests with their checks and reviews, and merges one when you say so |
| `teamcity` | shows how far a merged change has come through your environments |
| `git` | shows working folders, and your review of a change before it is committed |
| `delivery` | remembers which part of a ticket became which pull request, and what comes next |
| `tests` | keeps the last test results of each folder |
| `datadog` | reads metrics, and checks them against the limits you set |
| `dotnet` | says which coding rules count for a C# or .NET file |
| `claude` | starts and follows Claude Code sessions, and lets them ask forge through MCP |
| `claude-mod` | the tree in a pane beside the chat in Claude Code |
| `tree` | draws everything that is linked as one tree |
| `web` | forge in the browser |

## Start

You need [Bun](https://bun.sh) 1.3.14 or newer, on macOS or Linux. The `github` plugin uses [`gh`](https://cli.github.com), signed in with `gh auth login`.

```bash
git clone https://github.com/imhalawa/forge.git
cd forge
bun run start
```

It installs, builds every plugin, starts the core and prints the address of the web page. Settings are on its Plugins page.

| Command | Does |
|---|---|
| `bun run start` | starts forge, or prints the address when it already runs |
| `bun run stop` | stops it |
| `bun run create-plugin <id>` | makes a new plugin that works |
| `bun run build-claude` | builds the two Claude Code parts into `dist/` |
| `bun run check` | types, style, layout and tests |

To see the pane and let sessions talk to forge, build the Claude parts and start Claude Code with them:

```bash
bun run build-claude
claude --plugin-dir dist/claude-session --plugin-dir dist/claude-mod
```

## First settings

`jira` and `delivery` start by copying from the older forge, when it was used on this computer. Without it, choose on the Plugins page:

| Plugin | Setting | Choose |
|---|---|---|
| `jira` | Source | `jira`, and fill in the site, your email and an API token |
| `delivery` | Source | `own` |

Everything forge keeps is in `~/.forge`: `core.db`, `config/` for your settings, `data/` for each plugin, and `core/logs/`.

## Where things are

| Folder | Holds |
|---|---|
| `packages/core` | the core: links, queries, commands, events and the plugins it runs |
| `packages/sdk` | what a plugin or client imports |
| `packages/catalog` | the queries, commands and events plugins share, with their inputs and outputs |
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

Both can be used on one computer. They share `~/.forge`, and this version only reads what the older one keeps there.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
