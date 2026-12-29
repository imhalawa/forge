# Skills and Highlight to Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pick your own skills in plugin settings, see them all under `/`, and add highlighted text to the active agent's draft.

**Architecture:** The `claude` plugin lists the machine's skills and names that query in its manifest. A settings property with `"format": "skill"` renders as a picker fed by it. Highlighted text reaches the chat view through the shell's shared context `quote`.

**Tech Stack:** Bun, TypeScript, React, Fluent UI.

**Spec:** `docs/superpowers/specs/2026-12-29-skills-and-highlight-design.md`

## Global Constraints

- The web page names no plugin: what it needs comes from manifests.
- Existing `/` commands, comments and editor selection keep working.
- An empty skill setting keeps today's behaviour.
- Selected text is sent only when the user sends the message.
- Short readable lines, one job per file. Every control named and 24px+, none hover-only. No `·` separators.
- Commit by path only; other sessions edit this repo.

## Review Focus

- A skill folder with a broken or missing `SKILL.md` frontmatter: skipped, the others still list.
- A saved skill that is no longer installed: the setting still shows its name.
- A selection inside a text box or the chat draft itself: no button.
- A very long selection: quoted whole up to 4000 characters, then marked as cut.
- No active agent: no button.

---

### Task 1: List the skills on the machine

**Files:**
- Create: `plugins/claude/src/adapters/skill-files.ts`, `plugins/claude/src/queries/list-skills.ts`, `plugins/claude/test/skills.spec.ts`
- Modify: `plugins/claude/manifest.json` (`contributes.skills: "list-skills"`), `packages/sdk/src/contributes.ts` (`skills?: string`, same validation as `needsYou`)

**Interfaces:**
- Produces: `readSkills(claudeFolder: string): Promise<Skill[]>`, `type Skill = { name: string; description: string }`; query `list-skills` answers `{ skills: Skill[] }`.

- [ ] Failing test `lists personal and plugin skills by name`: a temp folder with `skills/review-it/SKILL.md`, one broken `skills/broken/SKILL.md`, and `plugins/installed_plugins.json` pointing at an install path holding `skills/tidy/SKILL.md` for plugin `acme`. Expect `[{name:'acme:tidy',…},{name:'review-it',…}]`, sorted by name, `broken` absent.
- [ ] `bun test plugins/claude/test/skills.spec.ts` fails.
- [ ] Implement, reading the Claude folder from the plugin's existing setting.
- [ ] Test passes, `bun run check` passes.
- [ ] Commit: `List the skills on this machine`.

### Task 2: Pick a skill in plugin settings

**Files:**
- Modify: `packages/web/page/src/domain/settings-fields.ts`, `organisms/setting-field.tsx`, `organisms/settings-form.tsx`, `plugins/review/settings.schema.json` (`reviewSkill`: title `Code review`, `"format": "skill"`), `plugins/review/src/domain/review-request.ts`
- Test: `packages/web/test/settings-fields.spec.ts`, `plugins/review/test/review.spec.ts`

**Interfaces:**
- Consumes: `contributes.skills`, `Skill`.
- Produces: `kindOf({ type: 'string', format: 'skill' }) === 'skill'`; `SettingField` takes `skills?: { name: string; description: string }[]`.

- [ ] Failing tests: the `kindOf` line above; `reviewRequest(address, 'x', undefined, 'code-review')` contains `Use the /code-review skill for the review.`
- [ ] Implement. The picker is a Fluent `Combobox` with `freeform`, so a saved name that is not listed stays shown; its first option is `None` and saves nothing. The form asks the query named by the running plugin's `contributes.skills`; with none, the field is a text box. `followUpRequest` uses the same sentence.
- [ ] Tests and `bun run check` pass; screenshot the Review settings.
- [ ] Commit: `Pick the code review skill from the installed ones`.

### Task 3: Every skill under `/`

**Files:**
- Modify: `plugins/claude/page/src/domain/mention.ts`, `hooks/use-mention.ts`, `organisms/chat-pane.tsx`, `page/styles.css`
- Test: `plugins/claude/test/mention.spec.ts`

**Interfaces:**
- Produces: `commandsFor(commands: Skill[], typed: string): { value: string; about: string }[]`, value `/name`, no cap, names starting with `typed` first.

- [ ] Failing test: 12 commands and `typed = ''` returns 12; `typed = 'rev'` puts `/review-it` before `/code-review`.
- [ ] Implement. Each row shows the name with the description under it; the list scrolls inside 40vh and keeps the marked row in view. Files keep the cap of 8.
- [ ] Check in the running page that a skill of yours is listed; if the session's list lacks some, merge `list-skills` in, session entries winning.
- [ ] Tests and `bun run check` pass; screenshot.
- [ ] Commit: `List every command and skill under / with what it does`.

### Task 4: Add highlighted text to the chat

**Files:**
- Create: `packages/web/page/src/domain/quote.ts`, `organisms/quote-button.tsx`, `packages/web/test/quote.spec.ts`
- Modify: `pages/workbench.tsx` (mount the button), `plugins/claude/page/src/organisms/chat-pane.tsx`

**Interfaces:**
- Produces: `type Quote = { text: string; from: string }`, `quoteBlock(quote: Quote): string`, shared context name `quote`.

- [ ] Failing test: `quoteBlock({text:'a\nb', from:'src/widget.ts'})` is `From src/widget.ts:\n> a\n> b\n\n`; a 5000 character text is cut at 4000 and ends with `> (cut)`.
- [ ] Implement. On `selectionchange`, a button `Add to chat` (also reachable by ⌘⇧L) sits by the selection, not over it; none inside `textarea`, `input` or `[contenteditable]`, and none without an active agent. `from` is the closest `[data-file]`, else the page title. The chat pane appends the block to its draft, clears the context and focuses the field.
- [ ] Tests and `bun run check` pass; screenshot the button and the draft.
- [ ] Commit: `Add highlighted text to the chat with where it came from`.

### Task 5: The same from a diff

**Files:**
- Modify: `plugins/review/page/src/organisms/code-diff.tsx` or the file that draws the selection's comment button, using `Picked` from `hooks/use-editor-input.ts`

**Interfaces:**
- Consumes: shared context `quote`, `Picked.selected`, `line`, `endLine`, the file's `path`.

- [ ] Add `Add to chat` beside the existing comment button on a selection; `from` is `path:line` or `path:line-endLine`. The editor package cannot import the web domain, so it sets `{ text, from }` only.
- [ ] `bun run check` passes; screenshot a selection in a diff.
- [ ] Commit: `Add selected diff lines to the chat`.
