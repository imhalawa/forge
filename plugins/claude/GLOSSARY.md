# Claude

Claude Code sessions that Forge starts and follows.

## Language

**Session**:
One conversation with Claude Code, in one folder.
_Avoid_: Chat, agent, process

**Chat**:
What you and one session wrote to each other.
_Avoid_: Thread, conversation

**Inactive**:
A session that has not reported for 2 minutes. Sending it a message resumes it.
_Avoid_: Dead, closed

**Reported session**:
A session that reports its own status to Forge.
_Avoid_: Connected

**Sub-agent**:
An agent a session starts inside itself. It takes no messages from outside.
_Avoid_: Worker, child

**Part of**:
A session placed under another one, because that session started it or you moved it there.
_Avoid_: Child, parent

**Message**:
Text for a session, kept until the session has handled it.
_Avoid_: Prompt, task

**Prompt**:
A permission, question or plan a session waits for you to answer.

**Agent tool**:
A query or command that a plugin lets an agent use, through one MCP server.
_Avoid_: Skill, command
