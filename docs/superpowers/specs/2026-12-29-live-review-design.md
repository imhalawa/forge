# Live code review: design

Status: draft for approval. Nothing here is built.

## Intent
The review page becomes a workspace like Claude Design, for code: chat on one side, the code on the other,
changing as you talk. It should make review faster, and you should not have to correct the same thing twice.

## Goals
- A comment is a thread. You can talk in it at once, also while the agent is working on other comments.
- Comments and chat go to the session Forge is already attached to for that folder.
- The diff updates while the agent edits.
- Lasting lessons are saved from the conversation as it happens.
- Threads are temporary: they go when the pull request is created.

## Not now
- Typing in the code on the review page. "Open in the editor" stays.
- A separate, fresh session per review.

## The attached session
- When a review opens, its attached session is the newest session that works on the folder and is not a reviewer
  (the rule `git/send-review` uses today). It is stored with the review.
- A review is one folder on one branch (my call). A new branch picks its attached session again. If the stored
  session can no longer be woken, the page offers to replace it.
- A stopped attached session is woken by the next message. With none at all, the page offers to start one,
  and that one becomes the attached session.
- The chat pane shows sessions as tabs. The attached session is the first tab and cannot be closed or replaced.
- "New session" opens another tab. Comments never go to it unless you say so in that thread (builder's call: leave this out at first).

## Context for a new session
A session started from the website gets a brief saying where it was started: the page, the address of the task,
part or review, the folder and branch, and the file and lines selected, when there are any.

## Threads
- A comment or reply is sent as soon as you save it. There is no Send button.
- A thread shows: waiting, working, answered, resolved. Only you resolve it.
- The agent answers in the thread through a new forge tool, and marks what it is working on.
- To stay free to talk, the attached session hands fixes to background sub-agents, one at a time (my call:
  exact undo wins over parallel fixes).
- A suggestion from a reviewer agent becomes a thread when you keep it; until then it blocks nothing.
- The batch send stays for the terminal interface (my call).
- Approve stays blocked while a thread is not resolved.

## Live code
- The page reads the diff again when a file in the folder changes, and marks what just changed.
- Each agent answer that changed code can be undone on its own. If a later change touches the same lines,
  undo is refused and says why.

## Learning
- When something you say sounds like a lasting preference, the agent suggests a rule in the thread or chat.
- A suggested rule waits for your OK (my call: a wrong rule would steer every later agent).
- A kept rule is written to `~/.forge/rules`, limited to the file pattern it is about, or to all files.
- In a review this is the only capture flow, so one remark is not saved twice (my call).

## When the pull request is created
Threads of that branch are deleted. Extra tabs started from the review are stopped (my call).
The attached session and kept rules stay.
The review page is for the local change, not for the pull request: once the pull request exists, the branch takes
no new threads. Feedback on the pull request is handled outside this page.

## Who does what
| Plugin | Takes on |
|---|---|
| `git` | Threads and replies, the review's attached session, clean-up on pull request, undo |
| `claude` | Delivering messages, starting sessions with a brief, the reply tool in the session |
| `rules` | Suggested and kept rules |
| `web` | Threads under lines, chat tabs, live diff, the context for a new session |
| `github` | Nothing new: its change event tells that a pull request exists |

## Approaches
| Approach | Gets | Loses | |
|---|---|---|---|
| Attached session | Knows the change and your earlier talk | May be busy; stays after the pull request | Chosen |
| Fresh session per review | Free and disposable | Does not know why the code is so | Dropped |
| Fresh session with a brief from the attached one | Both, partly | Two agents on one folder, and chat moves away | Dropped |

## Risk to test first
I have not checked whether a message submitted to a busy session is read before its turn ends. If it is not,
"talk at once" depends on the session keeping its turns short by delegating. Test this before building threads;
if delegating is not enough, the approach is reopened.

## Build order
1. The test above. 2. Attached session, threads and replies. 3. Live diff. 4. Chat tabs and context.
5. Rules. 6. Undo. 7. Clean-up on pull request.
