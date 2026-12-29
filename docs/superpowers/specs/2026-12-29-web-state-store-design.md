# Central state for the web page: design

Status: draft for approval.

## Why

Each component fetches and keeps its own data. One event of any plugin makes every component fetch again, and the
same data is fetched twice (the review, by the workbench and by the review page). Plugins have no say in what is
refreshed: the page listens to a fixed list of event names.

## Goals

- One store holds fetched data and the choices shared between parts of the page.
- Each thing is fetched once, and only what changed is fetched again.
- A plugin, also a new one, can say through the plugin API that something changed.
- The page never shows older data than it does today.

Not in scope: plugin code running in the page, plugins putting their own data in the store, visual changes.

## Approaches

| Approach | Trade-off | Decision |
|---|---|---|
| Redux Toolkit with RTK Query | Fetch once and refresh by tag are built in. A new library | Chosen |
| Zustand | Small. The refresh rules are ours to write | Dropped |
| Own store | No library. Most code to get right | Dropped |

## Design

**In the store:** every answer from the core; open pages, pane sizes and visibility, review layout, picked session.
**Stays in the component:** text being typed, hover and open-menu state, editor internals.

**Plugin API:** the SDK gets one call, `changed(core, address)`. The page hears the event name and the address,
not only the name. The fixed list in `plugins/web/src/listeners/any-change.ts` stays for existing events and
includes the new one.

**What is fetched again:**

- A query about one address: when an event names that address.
- A query built from many addresses (work tree, lists, links): on every event.
- An event without an address, a reconnect, or the window getting focus: everything, as today.

**Replaced code:** the `Tick` context and the per-hook copies of fetched data are removed in the same change.
`useAsked` and `useKept` stay as thin hooks over the store.

## Left to the builder

- Whether two plugins may send the same event name, or each plugin needs its own declared name.
- The order in which hooks move to the store, keeping the page working after each step.

## Before building

- Installing `@reduxjs/toolkit` and `react-redux` from npm needs your OK.
- Another session is editing the web page now. Building starts when that work is committed.
