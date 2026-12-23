# forge

[![Tests](https://github.com/imhalawa/forge/actions/workflows/tests.yml/badge.svg?branch=legacy)](https://github.com/imhalawa/forge/actions/workflows/tests.yml)

> This is the older version of forge, as one Claude Code plugin. The current one, a core with plugins, is on [`main`](https://github.com/imhalawa/forge).

forge is a [Claude Code](https://code.claude.com) plugin and mod. It takes one ticket from planning to a verified, cleaned-up finish, and you call only one command: `/forge`.

Each time you run it, forge works out where the ticket stands, does the next thing, and asks you only what is yours to decide: one question at a time, with buttons. A side pane shows the whole ticket as a tree, live.

## The life cycle

| Step | What forge does | What you do |
|---|---|---|
| 1. Plan | Investigates the current state, what "done" means and how each part of it is verified. Breaks the work into sub-tasks and pull requests, and creates the sub-tasks in your tracker. | Confirm the problem, the approach and the sub-tasks. |
| 2. Implement | Builds each pull request in its own worktree, test first, one rule at a time, and leaves the change unstaged. Commits only what you staged, opens the pull request, follows its checks and reviews, and fixes what is its own fault. | Review and stage each change in the browser, the terminal or your editor. Approve opening and merging. |
| 3. Deploy | Shows each merged pull request's testing, acceptance and production state under it, read live from TeamCity. Never approves or re-runs a deploy; starts a waiting one only on your yes. | Nothing, unless a deploy fails. |
| 4. Verify | Checks each done criterion in production when a source can prove it, such as a Datadog query. | Check the criteria nothing can prove, with the steps Plan wrote down. |
| 5. Clean up | Removes the worktrees, branches and sessions it made, and leaves the sub-tasks and the ticket in the tracker's done status (Resolved or Done, never Closed). Keeps anything not committed and pushed. | Say yes. |

A missing piece found later goes back to Plan: forge works out the gap, fits it in, and adds sub-tasks and pull requests for it.

## What you see

- **The pane:** opens by itself once you name a ticket forge runs, or Claude works on one. It is a tree of the five steps. Each sub-task has its pull requests under it, with CI, reviewers and size. While a change builds, a section below the tree ticks off its rules. Amber marks what needs you, and nothing else is amber.
- **The forge app:** press the browser icon on a ticket in the pane, or ask Claude to open the forge app. It shows the same store as the pane, and changes go both ways:
  - *Work:* the tree of every run. Fix or answer a comment, turn on auto-fix, tick off a criterion, let the chat find a missing pipeline, or continue the run. Each card says what the run waits on. Forge checks every run against its schemas and its naming rules, fills a missing Jira title or link itself, and lists the rest with a Fix button. Work for Claude goes to the open chat of that run. The run's chat is beside it. The braces icon edits the stored run, checked against its schema, and never over a newer change.
  - *Chats:* every open Claude Code chat with forge, and whether it works, waits on you or is ready. Read its answers and send it a message. Permission questions are answered in the terminal. Forge keeps the last 40 messages of a chat in its own store, and deletes them a day after the chat closes.
  - *Zen mode:* the app uses the whole window; press `z` to centre the content. Drag the line between two panes to resize them, and press `h` on *Work* to hide finished work.
  - *Notifications:* the bell and a card tell you when a chat is done or waits on you, and what happened to a run. Each entry has its date and time, and *Clear* empties the list. *Settings, Notifications* turns each kind on or off for the app, the desktop and the terminal; desktop ones show while the page is in the background.
  - *Settings:* the editor, the pipelines of each repository, what each state of GitHub, TeamCity and Jira means, and every table of the store. Tokens stay in Claude Code's settings and are never shown.
- **Review in the browser:** the review button opens the change's diff in your browser, from the terminal and the desktop app alike. Select any text, or drag over the line numbers, and press Comment (`c`). It shows one file at a time: stage it (`s`) to go to the next one, move with `n` and `p`, list the files by name or by folder (`g`), and switch between two columns and one with `v`. Approve opens the pull request, with the files you staged or with all of them: your forge chat commits, tests, pushes and opens it. Return saves a comment, and Ctrl or ⌘ with Return sends them all; `?` lists every key. The page opens again at the file and line you left, keeps the comments you sent beside the code, and marks files that changed since you looked. Send hands the comments to your forge chat, which passes them to the session that built the change, so keep that chat open. The page is served only to your own computer.
- **Review in the terminal:** ask for the review in the terminal to get the same diff beside the chat. Click a line, then use the keys: arrows move, shift selects a range, `c` comments, `x` deletes a comment, `s` stages or unstages the file, `n` and `p` change file, `f` lists the files, `v` shows the two sides next to each other, `e` opens the editor, and Return sends.
- **Cards in the chat:** every report is drawn from a fixed template (review, commit, checks failing, ready to merge, merged, missing piece, deploy failed, verify, clean up, done). Forge fills in the blanks and the mod writes the words, so every card of one kind reads the same.
- **Questions:** always the question dialog, never prose. "Other" always lets you type your own answer.

## Requirements

- Claude Code with mods (the desktop app shows the pane and the cards).
- `git`, and [`gh`](https://cli.github.com) signed in with `gh auth login`.
- [Bun](https://bun.sh), for the hooks and the store server. `bun` must be on the PATH of the app that starts Claude Code: a Dock-launched desktop app may not see `~/.bun/bin`.
- A tracker connected to Claude Code, for tickets and sub-tasks. Jira is the one forge is used with.
- For Deploy, the TeamCity tools in Claude Code. For Verify by forge, the Datadog tools. Without them, forge asks you instead.
- VS Code, to review and stage changes in an editor.

## Quick start

1. Install the plugin:
   ```
   /plugin marketplace add https://github.com/imhalawa/forge.git#legacy
   /plugin install forge@forge
   ```
2. Restart Claude Code.
3. In a repository the ticket touches, run `/forge PROJ-123` (or `/forge:forge PROJ-123`). After that, `/forge` alone carries on with the ticket from the branch you are on.

## Safety

- Never pushes to an `upstream` remote, and never bypasses a merge rule.
- Never merges, opens a pull request or cleans up without your answer.
- Never replies to or resolves a review thread.
- Never removes a worktree or branch with work that isn't committed and pushed.
- No AI attribution in commits, pull requests or comments.

State lives in `~/.forge/<ticket>.json`, one file per ticket.

## Inside

| Part | Where |
|---|---|
| The skills: `forge`, the only one you call, and `plan`, `implement`, `ship`, `deploy`, `verify`, `cleanup` | `skills/` |
| The card templates | `skills/forge/templates.md`, drawn by `src/views/templates.tsx` |
| The pane and the cards | `src/register.tsx`, `src/views/` |
| The UI kit, shared with the author's other mods | `src/kit/` |
| The state file | `src/scripts/registry.ts` |

`cq-dotnet` and `capture-rule` are the C# code rules forge follows when it writes C#, and a skill that adds a rule you state to them.

## Checks

```bash
bun test test/scripts test/server
claude plugin test .
claude plugin validate .
claude plugin eval . --runs 1
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems privately: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
