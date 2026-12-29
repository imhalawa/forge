# Git

The folders on your computer where code changes, and the review of a change before it is committed.

## Language

**Working folder**:
A folder with the files of one branch.
_Avoid_: Workspace, checkout, repo

**Worktree**:
An extra working folder of the same repository.
_Avoid_: Clone, copy

**Main folder**:
The first working folder of a repository. It is never removed.

**Changed file**:
A file that differs from the base branch.
_Avoid_: Modified file

**Version**:
What a file looked like at one moment. A comment or approval is about one version.
_Avoid_: Hash, revision

**Staged**:
Chosen for the next commit.
_Avoid_: Added, indexed

**Reviewed**:
A file you marked as looked at, in the version you saw. Forge keeps the mark, so unstaging the file does not remove it.
_Avoid_: Done, checked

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
