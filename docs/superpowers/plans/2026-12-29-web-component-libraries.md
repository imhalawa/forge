# Web page on library components

Goal: `packages/web/page` uses library components. Hand-made only where no library does the job.

## Map

| Hand-made today | Becomes | From |
|---|---|---|
| `tool`, `press-button`, raw `<button>` | Button, ToggleButton, Tooltip | Fluent |
| raw `<input>` | Input, SearchBox | Fluent |
| file list, task tree, rows | Tree | Fluent |
| `<details>`, view sections | Accordion | Fluent |
| thread cards | Card, Badge | Fluent |
| `tab-row`, `page-tabs` | TabList | Fluent |
| review header, toolbars | Toolbar, ProgressBar | Fluent |
| `toasts`, `problem-notice` | Toast, MessageBar | Fluent |
| tables, `empty` waiting states | Table, Skeleton | Fluent |
| `file-icon` letter marks | file type icons | `material-icon-theme` (new) |
| `markdown` renderer | react-markdown with remark-gfm | new |
| `pane-divider`, pane and section sizing | resizable panels | `react-resizable-panels` (new) |
| `use-shortcuts`, key handling | hotkeys | `react-hotkeys-hook` (new) |
| `bar-charts` | charts | `@fluentui/react-charts` (new) |

Stays hand-made: Monaco view zones for inline comments, domain logic, page layout CSS.

## Order

One commit per step, each replaced file deleted in the same commit.

1. File icons.
2. Buttons and inputs, all pages.
3. Review page: file Tree, Accordion, thread Card and Badge, Toolbar.
4. Other pages: tabs, trees, tables, toasts.
5. Panes: resizable panels.
6. Markdown, shortcuts, charts.
7. Remove the CSS nothing uses.

## Done per step

- `bun tools/check.ts packages/web` passes.
- Every action, key and saved setting works as before.
- Text 13px or more, 8px or more between controls, controls named and 24px or more.
- Built from a clean worktree and checked in the browser with a screenshot.

## Choices made while executing

- The changed files are a Fluent Tree; single letters skip its type-ahead so review shortcuts keep the focus.
- Both bar charts are Fluent ProgressBar rows; `@fluentui/react-charts` is removed.
- Line breaks in Markdown come from `domain/markdown-shape.ts`.
- Native on purpose: the hidden file pickers, Markdown output, Monaco comment slots.
- The work item tree is a Fluent Tree, the task page Fluent Tables, view sections a Fluent Accordion.
- Pane dividers drag and step with `useMove` from `@react-aria/interactions`; the layout stays CSS.
- Decided 2026-12-29: pane sizing stays on `useMove` with CSS layout.
  `react-resizable-panels` splits a fixed height, so sections and an empty bottom panel could not fit their content,
  and its arrow keys step 5% instead of 16px.
- Accepted as they are: the file chooser behind a Fluent button, `react-markdown`'s tags, Monaco's comment nodes,
  drag to reorder sections, and the `@` file suggestions.
- Counts stay icon with words: a Fluent Badge draws 12px text, under the 13px floor.
