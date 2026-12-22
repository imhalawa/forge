---
paths: ["src/server/**", "src/scripts/**", "schemas/**", "types/**", "src/adapters/poller.ts", "src/adapters/store.ts", "src/register.tsx", ".claude-plugin/plugin.json"]
---
## Store server
- One forge store server, owned by no Claude session, tracks every session and gives each its forge state. The first session to find it down starts it. Never two at once.

## Store schema
- Every store write matches one JSON Schema of forge's own values: issue types, states, environments, row fields. Vendor values map in first. Never a free-form field.
