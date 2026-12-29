# Review Threads Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A review comment is a thread that reaches the attached session at once and is answered on the page.

**Architecture:** `git` keeps threads and the attached session of a review. The session part of `claude` hands a
waiting message to a busy session on its next tool result, and submits it only when the session is idle. The
agent answers through one new forge tool; the web page shows the thread under the line.

**Tech Stack:** Bun, TypeScript, React, Fluent UI, Claude Code mod API.

**Spec:** `docs/superpowers/specs/2026-12-29-live-review-design.md`

This is the first of three plans: it covers build order 1 and 2. Next: live diff, chat tabs and context. Then:
rules, undo, clean-up on pull request.

## Global Constraints
- Comments go to the session Forge is already attached to; no new review session.
- A comment or reply is sent as soon as it is saved. A thread is waiting, working, answered or resolved. Only the user resolves it.
- Approve stays blocked while a thread is not resolved. An unkept suggestion blocks nothing.
- The batch `send-review` keeps working for the terminal interface.
- Every current behaviour not named here stays. One file, one job; short lines.
- Sample data uses made-up names (`acme-api`, `Widget`).
- Commit straight to `main`, only your own files, no attribution line. Other people's uncommitted edits in `plugins/web` stay out of your commits.

## Review Focus
1. Send fails (no session): the comment is kept as "Not sent yet" and can be sent later.
2. A message must not arrive twice: once on a tool result, then again when the session goes idle.
3. A sub-agent's tool call must not swallow the user's message.
4. A reply to a resolved thread reopens it as waiting.
5. The agent answers a thread the user deleted or resolved: a clear refusal, nothing changes.

---

### Task 1: Hand a waiting message to a busy session

`$.prompt.submit` runs "once the session is idle" (mod API types), so a comment sent during a long turn waits for
its end. A tool result can carry `context`, as `add-coding-rules` already does.

**Files:**
- Create: `plugins/claude/session/src/domain/mid-turn.ts`
- Modify: `plugins/claude/session/src/jobs/deliver-messages.ts`, `plugins/claude/session/src/register.ts`
- Test: `plugins/claude/test/mid-turn.spec.ts`

**Interfaces:**
- Produces: `midTurnText(messages: { id: number; text: string }[]): string | undefined`;
  `handOver($): Promise<string | undefined>` in `deliver-messages.ts`.

- [ ] **Step 1: Failing test**

```ts
test('waiting messages are framed as the user speaking', () => {
  expect(midTurnText([])).toBeUndefined()
  expect(midTurnText([{ id: 1, text: 'Why new?' }, { id: 2, text: 'And this?' }])).toBe(
    'The user wrote this while you were working. Answer it now, then go on:\n\nWhy new?\n\nAnd this?',
  )
})
```

- [ ] **Step 2:** `cd plugins/claude && bun test --reporter=junit --reporter-outfile='/var/folders/8z/t6n3vqj54ybc7y09smqw8v300000gp/T/forge-tests/toolu_01LYFVP6wssWnPjYhW1NScc6/0.xml' mid-turn` — FAIL, module missing.
- [ ] **Step 3:** Write `midTurnText`. `handOver` reads `read-session-messages`, skips ids already in `outcomes`,
  confirms each with `confirm-message-handled`, returns `midTurnText`. `deliver` does nothing when
  `stateNow()` is `working` or `waiting`. In `tool.call`, after `next`, only when `event.agentId === undefined`
  and `result.deny === undefined`, append `handOver($)` to `result.context` beside the rules.
- [ ] **Step 4:** `bun test && bun run types` — PASS.
- [ ] **Step 5: Try it for real.** `bun run build-claude`, start a session, give it a task with several tool calls,
  send a message from the Forge chat. Pass: the agent answers before its turn ends, once. **If it ignores the
  message, stop and take the result to the user: the spec reopens the approach.**
- [ ] **Step 6:** Commit `Hand a waiting message to a busy session on its next tool result`.

### Task 2: Threads and the attached session in git

**Files:**
- Create: `plugins/git/src/domain/thread.ts`, `plugins/git/src/store/attached-sessions.ts`,
  `plugins/git/src/adapters/attached-session.ts`, `plugins/git/src/events/review-thread-changed.ts`
- Modify: `plugins/git/src/domain/comment.ts`, `domain/shapes.ts`, `domain/approval.ts`,
  `commands/send-review.ts`, `commands/change-review-comment.ts`, `commands/approve-review.ts`, `queries/read-review.ts`
- Test: `plugins/git/test/threads.spec.ts` (uses `made-up-review.ts`)

**Interfaces:**
- Produces:
  - `type Reply = { id: string; from: 'you' | 'agent'; text: string; at: number }`
  - `type ThreadState = 'waiting' | 'working' | 'answered' | 'resolved'`
  - `Comment` gains `replies?: Reply[]` and `state?: ThreadState`
  - `attachedSession(core, folder: string, branch: string): Promise<string>` — the stored one, else the newest
    `agent.works-on` session that is not a reviewer (moved from `send-review`), stored under `folder\nbranch`;
    throws `NO_SESSION`
  - `change-review-comment` input gains `change: 'reply' | 'resolve'` and `send?: boolean`
  - `read-review` output gains `session?: string`
  - Event `review-thread-changed`, data `{ id: string }`

- [ ] **Step 1: Failing tests**

```ts
test('a comment saved with send reaches the attached session as a waiting thread', async () => {
  // add with send: true -> state 'waiting', isSent true, asked send-session-message at 'claude:abc',
  // text contains the comment's id and 'reply-review-comment'
})
test('a failed send keeps the comment, unsent', async () => {
  // sendFails: true -> change resolves; comment has no state and no isSent
})
test('the attached session does not change when a newer one appears', async () => {
  // links: abc, send; add a newer link 'claude:def'; reply -> still 'claude:abc'
})
test('a reply reopens a resolved thread', async () => {
  // resolve -> 'resolved'; reply -> 'waiting', replies.at(-1).from === 'you'
})
test('approve is refused while a thread is not resolved', async () => {
  // waiting -> rejects THREADS_OPEN ('Resolve every comment thread before you approve.'); resolved -> approves
})
```

Fill each body with the calls and `expect`s its comment names, in the style of `review.spec.ts`.

- [ ] **Step 2:** `cd plugins/git && bun test --reporter=junit --reporter-outfile='/var/folders/8z/t6n3vqj54ybc7y09smqw8v300000gp/T/forge-tests/toolu_01LYFVP6wssWnPjYhW1NScc6/1.xml' threads` — FAIL.
- [ ] **Step 3:** Implement. Each sent message is `reviewPrompt` for that one thread, ending with:
  `Reply in the thread with the forge reply-review-comment tool: address git:<folder>, id <id>. Say "working" before you change code. Hand code changes to a background sub-agent, one at a time.`
  `send` stays optional, so the terminal's batch flow is unchanged; `send-review` uses `attachedSession`.
- [ ] **Step 4:** `bun test && bun run types` — PASS, including the existing `review.spec.ts`.
- [ ] **Step 5:** Commit `Keep review comments as threads with one attached session`.

### Task 3: The agent's reply tool

**Files:**
- Create: `plugins/git/src/commands/reply-review-comment.ts`
- Test: `plugins/git/test/threads.spec.ts`

**Interfaces:**
- Consumes: `Reply`, `ThreadState`, `review-thread-changed`.
- Produces: command `reply-review-comment`, `forAgents = true`, input `{ id: string; state: 'working' | 'answered'; text?: string }`;
  `reply(reviewed: ReviewedFolder, input): Promise<object>`.

- [ ] **Step 1: Failing test**

```ts
test('an agent marks a thread working, then answers it', async () => {
  // reply working -> state 'working', no new reply
  // reply answered with text -> state 'answered', replies.at(-1) matches { from: 'agent', text }
  // unknown or resolved id -> rejects 'That thread is closed.'
  // answered without text -> rejects 'An answer needs a text.'
})
```

- [ ] **Step 2:** `bun test threads` — FAIL.
- [ ] **Step 3:** Implement. It is not added to the web plugin's `asks`: only agents call it.
- [ ] **Step 4:** `bun test && bun run types` — PASS.
- [ ] **Step 5:** Commit `Let an agent answer in a review thread`.

### Task 4: Threads on the page

**Files:**
- Create: `plugins/web/page/src/organisms/thread.tsx`, `plugins/web/page/src/domain/thread-mark.ts`
- Modify: `page/src/domain/review.ts`, `organisms/diff-comments.tsx`, `organisms/file-diff.tsx`,
  `hooks/use-review-actions.ts`, `pages/review-page.tsx`, `pages/workbench.tsx`
- Test: `plugins/web/test/thread-mark.spec.ts`

**Interfaces:**
- Consumes: `replies`, `state`, `session`, `change: 'reply' | 'resolve'`, `send`.
- Produces: `threadWords(comment: ReviewComment): 'Suggested by an agent' | 'Not sent yet' | 'Waiting for the agent' | 'The agent is working' | 'Answered' | 'Resolved' | 'The code changed since' | 'Sent'`;
  `FileActions` gains `reply(comment, text): void` and `resolve(comment): void`.

- [ ] **Step 1: Failing test**

```ts
test('a thread says where it stands', () => {
  expect(threadWords({ ...comment, state: 'waiting' })).toBe('Waiting for the agent')
  expect(threadWords({ ...comment, state: 'working' })).toBe('The agent is working')
  expect(threadWords({ ...comment, state: 'answered', isOutdated: true })).toBe('Answered')
  expect(threadWords(comment)).toBe('Not sent yet')
})
```

- [ ] **Step 2:** `cd plugins/web && bun test --reporter=junit --reporter-outfile='/var/folders/8z/t6n3vqj54ybc7y09smqw8v300000gp/T/forge-tests/toolu_01LYFVP6wssWnPjYhW1NScc6/2.xml' thread-mark` — FAIL.
- [ ] **Step 3:** Implement. Saving a new comment passes `send: true`. A thread shows its replies, a reply box
  (Enter saves) and a named "Resolve" button, each status with an icon and words. A resolved thread shows one line.
  The header's Send button stays for comments that failed to send and for kept suggestions.
  In a review, the chat defaults to `review.session` when set, else today's choice.
- [ ] **Step 4:** `bun test && bun run types && bun run --cwd ../.. build` — PASS.
- [ ] **Step 5:** Open the review page, comment on a line with a session attached, watch waiting → working →
  answered. Screenshot and check it; neighbouring controls at least 8px apart.
- [ ] **Step 6:** Commit `Show review comments as threads`.
