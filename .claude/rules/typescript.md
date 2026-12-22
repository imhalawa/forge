---
paths: ["**/*.ts", "**/*.tsx"]
---
## Code
- TypeScript on Bun is the only language. Never Python, shell or other scripts.
- No comments in code. Names carry the meaning.
- Plain domain names for every identifier: `workItem`, `pullRequest`, `ticket`. Never abbreviations or single letters.
- A regex is a named constant, used only when types or string methods cannot do the job.
- Standard TypeScript conventions: kebab-case file names, PascalCase types, camelCase values, UPPER_SNAKE constants, named exports, string unions over enums.
- Every vendor state comes from the vendor's own answer or the user's config: PR states, Jira statuses, CI results, deploy states. Never a hard-coded list of state values in types or code.
