# Glossary map

Every plugin has its own words. A word may mean something else in another plugin, so look in the glossary of the plugin you work in.

## Contexts

- [Home](./plugins/home/GLOSSARY.md): The first page, made of the widgets of your plugins
- [Jira](./plugins/jira/GLOSSARY.md): The tickets of your Jira
- [GitHub](./plugins/github/GLOSSARY.md): Pull requests, with their checks and reviews
- [TeamCity](./plugins/teamcity/GLOSSARY.md): How far a merged change has come through your environments
- [Delivery](./plugins/delivery/GLOSSARY.md): How one ticket is being delivered
- [Git](./plugins/git/GLOSSARY.md): The folders on your computer where code changes
- [Review](./plugins/review/GLOSSARY.md): Your review of a change before it is committed, and the page that shows it
- [Tests](./plugins/tests/GLOSSARY.md): The last test results of each working folder, whichever test program made them
- [Datadog](./plugins/datadog/GLOSSARY.md): Questions about your metrics that have a yes or no answer
- [Claude](./plugins/claude/GLOSSARY.md): Claude Code as an agent that does work for Forge
- [Claude mod](./plugins/claude-mod/GLOSSARY.md): Forge beside the chat in Claude Code
- [Coding rules](./plugins/rules/GLOSSARY.md): Which of your coding rules count for a file
- [Tree](./plugins/tree/GLOSSARY.md): Everything that is linked, drawn as one tree
- [Web](./packages/web/GLOSSARY.md): Forge in the browser, a part of the core and not a plugin

## Words every plugin shares

**Address**:
The name of one thing, starting with the plugin that owns it, such as `jira:ACME-12`.
_Avoid_: Id, url

**Link**:
A named line from one address to another. The links are what Forge itself owns.
_Avoid_: Relation, reference

**Query**:
A question a plugin answers without changing anything, such as `read-ticket`.
_Avoid_: Endpoint

**Command**:
Something a plugin does when asked, such as `merge-change`. The same command is never done twice.
_Avoid_: Action

**Event**:
Something that happened, told to whoever listens, such as `change-updated`.
_Avoid_: Message, signal

**Change**:
Code offered for merging, whichever tool holds it. On GitHub it is a pull request.
_Avoid_: PR, diff

**Agent**:
A program that thinks, such as a Claude session.
_Avoid_: Bot, AI

## Relationships

- **Jira to GitHub**: a ticket delivers changes.
- **GitHub to TeamCity**: a merged change starts a deploy.
- **GitHub to Git**: a change is built in a working folder.
- **Claude to Git**: a session works on a working folder. A sent review becomes a message to that session.
- **Claude to Tests**: a test command in a session becomes test results.
- **Delivery to Jira and GitHub**: a run knows tickets and changes by address only, and asks their plugin for the rest.
- **Tree to every plugin**: the tree follows the links and asks each owner how its node looks.
- **Web and Claude mod to Tree**: both draw the same tree.

## The same word, another meaning

- **Review**: on GitHub, what a colleague decided. In Git, your own comments before the commit.
- **Outcome**: in Tests, passed, failed or skipped. In Datadog, holds, fails or no data.
- **Row**: in Tree, a line a plugin adds. In Claude mod, any line on the screen.
