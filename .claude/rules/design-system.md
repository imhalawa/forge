---
paths: ["src/views/**", "src/kit/**"]
---
## Veneer
- Every icon, color and component in forge's views comes from the vendored Veneer kit in `src/kit`. A missing one is requested from Veneer, never built in forge.

## Tree
- The pane is one tree: stories as roots, TeamCity steps under their PR, criteria under one Acceptance criteria row. Steps show only from a live read. Never a chooser outside the tree.
