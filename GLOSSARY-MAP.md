# Glossary map

Each plugin has its own terms. The same term can mean different things in different plugins.

## Contexts

- [Home](./plugins/home/GLOSSARY.md): The first page, made of the widgets of your plugins
- [Jira](./plugins/jira/GLOSSARY.md): The tickets of your Jira
- [GitHub](./plugins/github/GLOSSARY.md): Pull requests, with their checks and reviews
- [TeamCity](./plugins/teamcity/GLOSSARY.md): Which environments a merged change is deployed to
- [Delivery](./plugins/delivery/GLOSSARY.md): How one ticket is being delivered
- [Git](./plugins/git/GLOSSARY.md): Your Git working folders
- [Review](./plugins/review/GLOSSARY.md): Your review of a change before it is committed, and the page that shows it
- [Tests](./plugins/tests/GLOSSARY.md): The latest test results of each working folder, whichever test program made them
- [Datadog](./plugins/datadog/GLOSSARY.md): Metric checks against limits you set
- [Claude](./plugins/claude/GLOSSARY.md): Claude Code sessions that Forge starts and follows
- [Claude mod](./plugins/claude-mod/GLOSSARY.md): Shows the Forge tree beside the Claude Code chat
- [Coding rules](./plugins/rules/GLOSSARY.md): Which of your coding rules count for a file
- [Tree](./plugins/tree/GLOSSARY.md): All linked items shown as one tree
- [Themes](./plugins/themes/GLOSSARY.md): Extra colour themes for Forge
- [Web](./packages/web/GLOSSARY.md): The Forge web app. It is part of Forge, not a plugin.

## Words every plugin shares

**Address**:
The name of one thing, starting with the plugin that owns it, such as `jira:ACME-12`.
_Avoid_: Id, url

**Link**:
A named line from one address to another. The links are what Forge itself owns.
_Avoid_: Relation, reference

**Query**:
A read request that changes nothing, such as `read-ticket`.
_Avoid_: Endpoint

**Command**:
A request that changes something, such as `merge-change`. It runs at most once per `commandId`.
_Avoid_: Action

**Event**:
Something that happened, delivered to subscribers, such as `change-updated`.
_Avoid_: Message, signal

**Change**:
Code offered for merging, whichever tool holds it. On GitHub it is a pull request.
_Avoid_: PR, diff

**Agent**:
An AI program that does work, such as a Claude session.
_Avoid_: Bot

## Relationships

- **Jira to GitHub**: a ticket is delivered by changes (pull requests).
- **GitHub to TeamCity**: a merged change starts a deploy.
- **GitHub to Git**: a change is built in a working folder.
- **Claude to Git**: a session works on a working folder. A sent review becomes a message to that session.
- **Claude to Tests**: a test command in a session becomes test results.
- **Delivery to Jira and GitHub**: a run refers to tickets and changes, and requests their details from their plugins.
- **Tree to every plugin**: the tree follows links and asks each owning plugin for its node.
- **Web and Claude mod to Tree**: both draw the same tree.

## The same word, another meaning

- **Review**: on GitHub, a reviewer's decision; in Git, your comments before commit.
- **Outcome**: in Tests, passed, failed or skipped. In Datadog, holds, fails or no data.
- **Row**: in Tree, a line a plugin adds. In Claude mod, any line on the screen.
