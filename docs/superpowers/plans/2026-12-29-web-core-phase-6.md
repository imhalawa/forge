# Chat, Agents and Steps Move to `claude` (Phase 6)

**Goal:** `plugins/claude` draws the chat, the Agents tab, the Steps tab and the agents count from its manifest.
The right pane comes from manifests only.

**Spec:** `2026-12-29-web-core-workbench.md`, "Phases" and the Phase 6 line. Its "Global Constraints" and
"Review Focus" apply.

## What `claude` adds to its manifest
| Key | Entry |
|---|---|
| `containers` | `chat`: title Chat, right, `order: 0` |
| `views` | `chat`: section of `chat`, `page/chat.js`, `opens: ['claude:']`, `accepts: 'read-session'` |
| `views` | `agents`, `steps`: bottom panel, `order` 1 and 2 |
| `status` | `count-sessions`, icon `claude`, `view: agents` |

## Shell interfaces
All generic; none names chat, `claude` or a plugin query.

| Interface | Change |
|---|---|
| `opens`, `accepts` | work on a section of a right pane container, not only on a page |
| opening such an address | sets `context:opened` `{ address, on, focus? }`, chooses the container, shows the pane |
| `useActive()` | `{ address?, work? }`; `address` only on a page of an address |
| `reveal(view)` | shows a view and its pane |
| `Head` | a section's module draws the header of its section |
| `useSlim(is)` | a view with nothing to show: the right pane is narrow and has no divider |
| Right pane, one section | the section fills the pane: no fold, no menu; the close button stays the shell's |
| Right pane, no container | no pane, toggle, divider or round button |
| Round button | named by the title the first right section told |
| Bottom panel | plugin tabs before Activity; with active work it opens on the first plugin tab |
| Status item | optional `icon` |
| Status bar | "n need you" is the shell's own button; the agents count is a status item |

## Files
| Where | What |
|---|---|
| `plugins/claude/page/src/chat.tsx`, `agents.tsx`, `steps.tsx` | the three views |
| `page/src/hooks/use-choice.ts`, `domain/choice.ts` | which agent is shown, shared by the three views |
| `page/src/domain/drafts.ts` | unsent text per agent; outlives an unmounted view |
| `page/src/hooks`, `molecules`, `organisms`, `domain` | moved from the shell: chat, thread, tools, plan, mention |
| `page/src/styles.css` | the moved rules, each selector under `.claude` |
| `plugins/claude/src/queries/count-sessions.ts` | "2 agents working" |
| `packages/web/page/src` | delete the moved files, `useChatChoice`, the `Chat` constant, the chat rules |

`useSessions`, `subAgentsFrom`, `Markdown`, `useAttach` and `AttachButton` stay in the shell (spec). The switcher's
Agents group stays the switcher's.

## Commits
1. Shell interfaces (no behaviour change).
2. Chat, Agents, Steps and the count come from `claude`; the shell code is deleted.

## Tests
- Shell domain: which right section opens an address; right tabs without `Chat`.
- `claude`: choice of agent (own page, review's session, part, pick, scope); drafts keep text written during a send or
  upload; the moved thread, mention and key rules; `count-sessions` words; page build of the three views.
- In the browser on an isolated `FORGE_HOME` with a scratch `claudeFolder` and made-up sessions only: chat states,
  unread edit and take back, suggestions, plan, tabs, under 1100px, review full layout, `claude` off.
