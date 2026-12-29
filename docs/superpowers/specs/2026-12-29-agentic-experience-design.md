# Agentic experience: gap list

Audit of 2026-12-29. Target: reviewing agent-written changes and supervising agents in the Forge web page matches
what current agentic tools give. No code was changed.

## How it was checked

- Code at `76c5d12`. Other sessions were committing during the audit, so re-check a `file:line` before using it.
- The running page at 1440px and 1100px: Home, a task, a review, Plugins, chat, notifications and the switcher.
  "News" is the notification bell; there is no News page and `#/news` shows Home.
- Not checked: dark mode, colour contrast, the bottom panel on screen, a screen reader.
- Public docs of the tools named under Sources.

## Already there

Line and file comments as threads that the agent answers, reviewer-agent suggestions to keep or dismiss, reviewed
marks that clear when a file changes, one or two columns, whole-file view, sticky file headers, a thread jump before
approval, desktop notifications, and a table of agents with what each does now.

## Who covers what

| Work | State | Covers |
|---|---|---|
| Chat rebuild | In the commits (`6768deb`, `b928b80`) and `7704c46`; no plan or spec found in `docs/superpowers` | Thread view, tool cards, grouped tool calls, failed calls, a "waits on you" notice, stopping a reply without ending the session (`interrupt-session`) |
| Fluent migration (`2026-12-29-web-component-libraries.md`) | In flight | Controls, names, sizes, toasts, tables. Step 5, pane sizing with `PaneDivider` still open, covers the 8px dividers measured on the review page (under the 24px it asks for) |
| Plugin phases (`2026-12-29-web-core-*.md`) | In flight | Review moves to `plugins/review`, pane containers, "Needs you" from plugins. No row below |
| Live review (`2026-12-29-live-review-design.md`) | Designed, not in the in-flight list | L1 to L4 |

## Gaps

P1 blocks or misleads a review, P2 slows it, P3 is polish or access that has a workaround.

| Id | Pri | What is missing | Evidence | Who | Done when |
|---|---|---|---|---|---|
| G1 | P1 | An agent's question or permission prompt cannot be answered from the page, and messages sent meanwhile are held | Chat: a message stays "not read by the agent yet" while the header says "Needs you". `tool-card.tsx:47` sends you to the terminal; `deliver-messages.ts:69` skips during a turn and `register.ts:92` hands over only after a tool returns. Home's "Answer" button (`home-page.tsx:49`) leads there. Claude desktop shows allow and deny cards [1] | New | A question's choice picked in the page reaches the agent and it goes on. A permission prompt shows the tool and its input with Allow and Deny. No "Answer" button ends in "use the terminal" |
| G2 | P1 | A turn that ends by asking you something is announced as "is done" | `register.ts:57` reports `idle` for every ended turn; `plugins/claude/src/store/sessions.ts:17` words that as "is done". Agent view separates "needs input" from "completed" [2] | New | A turn that ends with a question shows "Needs you" and its notice quotes the question. A finished one quotes its last line |
| G3 | P1 | No overview of a change: no summary, no grouping, no reading order | Review of 64 files opens on a flat run of files sorted by folder (`review-page.tsx:64`). CodeRabbit groups a change into ordered layers with summaries [3] | New | A review opens on what changed and why, with files in named groups in reading order, one line each, tests apart. It says when the files changed since it was written |
| G4 | P1 | No evidence that the change works: no test or check results beside the diff | Review header has progress, comments and Approve only. The `tests` plugin keeps results per folder which the tree shows (`plugins/tests/src/queries/read-tree-node.ts`) and the review never reads. Codex shows checks beside the review [4] | New | The review header shows the last test run of that folder: passed, failed, when, and "older than the change" when it is. Failures open from there |
| G5 | P1 | The diff is too narrow to review in | Review at 1440 and 1100 with the saved pane widths: about 480px for code (`pane-width.ts:4`), so two columns are never offered (`review-page.tsx:31` needs 640px), each file header takes three rows and the toolbar two. At 1100 the side panes do not give way. Workaround today: Full page (`f`) or Zen (`z`) in the View menu, which hide the chat behind a button | New | At 1440 an open review gives the diff 720px or more without changing saved widths elsewhere, file header and toolbar are one row each, and at 1100 the chat lies over the page |
| G6 | P1 | No way to see only what changed since you last looked | A changed file loses its mark and shows the whole diff again; `store/reviewed-marks.ts` keeps a version id, not the content. Graphite offers "hide reviewed changes" [5]; Codex has a "last turn" scope [4] | New. L1 marks what just changed, not since your mark | A file changed after you marked it offers "since your review" and shows only those lines |
| G7 | P1 | Suggested comments are a count you cannot act on | "8 to check" is plain text (`review-head.tsx:73`), the thread jump skips suggestions (`thread-mark.ts:17`), Approve stays the main button. Claude desktop steps through findings one by one [1] | New | The count steps through the suggestions in file order. The approve dialog says how many are unchecked. Approval still is not blocked |
| G8 | P1 | A file or hunk cannot be rejected | No revert on a file header (`file-diff.tsx`). Codex reverts by hunk, file or whole diff [4] | New; L4 undoes one agent answer only | A hunk or file can be reverted after a confirm that names it; the rest of the change is untouched; a revert over newer edits is refused |
| G9 | P2 | A waiting message cannot be edited or withdrawn | Waiting bubble in chat has no action. Codex lets queued messages be edited, reordered or deleted [6] | New | A message the agent has not read can be edited or removed, and a removed one never arrives |
| G10 | P2 | No single view of all agents by what needs you | The agent table is in the bottom panel, scoped to the current work and ordered by nesting (`session-rows.tsx`); the switcher shows name and state only. Agent view groups all sessions by attention with a summary and age [2] | New | One place lists every session under Needs you, Ready for review, Working, Done, each with what it does, how long, its folder and files changed |
| G11 | P2 | Notices vanish on reload and say little | Bell: "No notifications since you opened this page" (`notification-bell.tsx:51`); entries read "… is done" | New | The last 50 notices survive a reload with read state, each with its reason and a link |
| G12 | P2 | No context or cost per agent | Chat header shows state, folder and Stop. Claude desktop has a context meter and a usage ring [1] | New | The chat header shows context used as a percentage and the session's tokens |
| G13 | P2 | The changed-files list wastes its height and cuts names | With every file reviewed, the list is held to 35% of the window (`review.css:17`) above blank space; names wrap inside words. No filter for unreviewed, commented or suggested | New | The list fills the pane, a name is cut with its full path on hover, and those three filters exist |
| G14 | P2 | No plan to approve before an agent builds | No plan surface in chat or task; only a permission mode setting. Claude desktop has a plan mode [1] | New | A session's plan shows in the page and can be approved or sent back before files change |
| G15 | P3 | Single-key shortcuts cannot be listed or switched off; one key starts a reviewer agent | `use-shortcuts.ts`; `a`, `s` in `review-page.tsx:131-142`. WCAG 2.1.4 | New | `?` lists the shortcuts and they can be switched off |
| G16 | P3 | New agent messages and thread state changes are not announced | No `role="log"` or `aria-live` in `packages/web/page/src`; the only `role="status"` elements are three short notices | New | A screen reader hears each new agent message and thread state once |
| G17 | P3 | Whitespace changes cannot be hidden | No option in `view-menu.tsx` or `use-diff-editor.ts`. GitHub has one [7] | New | The View menu hides whitespace-only changes and keeps the choice |
| G18 | P3 | Open-page tabs stack into two rows and take height from the page | Home, task, review and Plugins at 1440 and 1100: two tabs, one above the other | New | Tabs stay on one row and cut or scroll their names at both widths |
| G19 | P3 | Rows do not line up and neighbours touch | Home: "Answer" sits mid-row, not at the row's edge. Plugins: the "On" marks form no column. Review at 1440 and 1100: the filter icon runs into "Filter files"; at 1100 a removed-line count touches the comment count | New | Row actions share the right edge, states share one column, and neighbours are 8px or more apart at both widths |

## Designed in live review, not being built

| Id | Pri | Gap | Evidence | Who | Done when |
|---|---|---|---|---|---|
| L1 | P1 | The diff is stale until you press "Changed, reload" | A file header says "Changed, reload" (`file-diff.tsx`) | Live review, not in flight | The diff follows the agent's edits and marks what just changed, without moving your place |
| L2 | P2 | A new chat does not know where you are | Live review, "Context for a new session" | Live review, not in flight | A session started from a review is told the folder, branch, file and lines |
| L3 | P2 | A correction is repeated to the next agent | Live review, "Learning" | Live review, not in flight | A suggested rule appears in the thread and is saved only on your yes |
| L4 | P2 | An agent's fix cannot be undone alone | Live review, "Live code" | Live review, not in flight | One answer's change is undone, or refused with the reason |

## Build order for the new gaps

Paths are today's. Phase 3 moves the review page into `plugins/review`, so steps 3 and 6 to 9 follow that move.

| Step | Gaps | Touches |
|---|---|---|
| 1 | G2 | `plugins/claude/session/src/register.ts`, `plugins/claude/src/store/sessions.ts`, `domain/glimpse.ts` |
| 2 | G1, first as a test of what the mod API can answer | `plugins/claude/session/src/{register.ts,jobs}`, `plugins/claude/src/{commands,domain}`, `molecules/tool-card.tsx`, `organisms/chat-pane.tsx`, `pages/home-page.tsx` |
| 3 | G7, G5, G13 | `organisms/{review-head,file-diff,file-list}.tsx`, `pages/review-page.tsx`, `domain/{next-thread,pane-width}.ts`, `hooks/use-pane.ts`, `review.css`, `workbench.css` |
| 4 | G9 | `plugins/claude/src/{commands,store/messages.ts,queries}`, `plugins/claude/session/src/jobs`, `organisms/{chat-pane,chat-thread}.tsx` |
| 5 | G12 | `plugins/claude/session/src`, `plugins/claude/src/{domain/session.ts,store/sessions.ts}`, `organisms/chat-pane.tsx` |
| 6 | G4 | `plugins/tests/src/queries`, `plugins/review/src/queries/read-review.ts`, `organisms/review-head.tsx` |
| 7 | G3 | `plugins/review/src/{commands,store,queries}`, `pages/review-page.tsx`, a new overview organism |
| 8 | G6 | `plugins/review/src/store/reviewed-marks.ts`, `plugins/git/src/queries/read-diff.ts`, `organisms/file-diff.tsx` |
| 9 | G8 | `plugins/git/src/commands`, `plugins/review/src/commands`, `organisms/file-diff.tsx` |
| 10 | G10, G11 | `molecules/session-rows.tsx`, `organisms/notification-bell.tsx`, `core-client/feed-slice.ts`, the `home` plugin |
| 11 | G14 | `plugins/claude`, `organisms/chat-thread.tsx` |
| 12 | G15 to G19 | `hooks/{use-shortcuts,use-diff-editor}.ts`, `molecules/{view-menu,needs-rows}.tsx`, `organisms/{chat-thread,thread,page-tabs,plugin-list,file-list}.tsx`, `workbench.css`, `library.css`, `review.css` |

Two choices need your decision before building: whether the page may grant agent permissions (G1), and whether
reverting from the page is allowed at all (G8), since both change what a web page can do on your computer.

## Sources

1. https://code.claude.com/docs/en/desktop
2. https://code.claude.com/docs/en/agent-view
3. https://docs.coderabbit.ai/change-stack/index.md
4. https://learn.chatgpt.com/docs/code-review.md?surface=app
5. https://www.graphite.com/docs/pull-request-versions
6. https://learn.chatgpt.com/docs/prompting
7. https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/reviewing-proposed-changes-in-a-pull-request
