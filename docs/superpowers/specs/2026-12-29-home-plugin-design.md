# Home is a plugin

Approved 2026-12-29. Changes the Home section of `../plans/2026-12-29-web-core-workbench.md`.

## Intent

Home is a `home` plugin, not a core page. The core stays a shell, and Home can be switched off, updated or replaced
like any plugin. Its sections are draggable widgets that other plugins provide.

## Design

- `plugins/home` owns the `#/home` page: the grid, dragging, widget widths and the saved order.
- Plugins enrol widgets in their manifest, as the plan already describes. `home` draws them.
- "Needs you" is a `home` widget: it merges every plugin's `needsYou` answers, with its count and buttons.
- Active work and Parts stay with `tree`, merged pull requests with `github`.
- Unchanged from the plan: two columns (one under 1100px), drag by the header or arrow keys, one or two columns wide,
  order and width kept, new widgets go to the end, no animation.
- With no widget enrolled, Home says so and links to Plugins.
- With `home` switched off, `#/home` opens Work, and the ribbon shows no Home.

## Non-goals

Widget settings, several Home pages, adding or removing single widgets.

## Approaches

- **A `home` plugin (picked).** Meets the ask. Needs plugin-drawn pages (Phase 3) first.
- **A core page with plugin widgets (the plan so far).** Simpler, but Home is not a plugin.

## Left to the builder

How the shell hands other plugins' widgets and `needsYou` answers to `home`, within the manifest and Shell API.
