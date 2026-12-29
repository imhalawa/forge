# Claude

Claude Code as an agent that does work for Forge.

## Language

**Session**:
One conversation with Claude Code, in one folder.
_Avoid_: Chat, agent, process

**Chat**:
What you and one session wrote to each other.
_Avoid_: Thread, conversation

**Gone**:
Said of a session that has not been heard of for a while. A message wakes it.
_Avoid_: Dead, closed

**Reported session**:
A session that tells Forge itself how it is doing.
_Avoid_: Connected

**Sub-agent**:
An agent a session starts inside itself. It takes no messages from outside.
_Avoid_: Worker, child

**Part of**:
Said of a session that belongs under another one: that session started it, or you put it there.
_Avoid_: Child, parent

**Message**:
Text for a session, kept until the session has handled it.
_Avoid_: Prompt, task

**Agent tool**:
A question another plugin lets an agent ask. The agent gets them all through one MCP server.
_Avoid_: Skill, command
