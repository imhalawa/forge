# Review

Your look at a change before it is committed.

## Language

**Reviewed**:
A file you marked as looked at, in the version you saw. Forge keeps the mark. Marking stages nothing; approving does.
_Avoid_: Done, checked

**Since your review**:
Only the lines that changed after you marked a file as reviewed.
_Avoid_: Last turn, incremental diff

**Review**:
Your comments on a working folder, and whether you approved it.
_Avoid_: Pull request review

**Draft comment**:
A comment you wrote but have not sent yet.
_Avoid_: Pending, unsaved

**Suggested comment**:
A comment an agent wrote on your request. It is sent only after you keep it.
_Avoid_: Finding, AI comment

**Reviewing agent**:
An agent you asked to review a change. It writes suggested comments and changes no file.

**Outdated comment**:
A comment about a version that has changed since.
_Avoid_: Stale

**Approval**:
Your yes to the exact versions you looked at.
_Avoid_: Sign-off

**Review agent**:
The one agent session that reviews the change of a branch. Asking again goes to it, so it knows what it said before.
