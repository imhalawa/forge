---
name: deploy
description: Use when forge has a sub-task whose pull requests are all merged and needs to know where it is in testing, acceptance and production.
argument-hint: <parent key>
user-invocable: false
---

Deploy follows each sub-task to production. The pipelines run testing, acceptance and production in a chain on their own: forge reads where each one is, never approves, promotes or re-runs one, and starts a deploy only when it is `waiting` and the user says yes. Follow `forge:forge`'s rules for everything the user sees.

Nothing here polls. The forge mod reads TeamCity itself, every 30 seconds while a build runs and every 3 minutes while a merged PR waits for one, and keeps what it finds in the forge store. The pane draws each merged PR's environments under it. Read the same answer with the forge store's `status` tool (`<parent key>`):
- `live`: the sub-tasks that are done in the plan's last environment, with every one of their PRs.
- `registry.deploy`: per sub-task, each environment as `done`, `running`, `failed`, `waiting` or `pending`.
- `facts.<PR url>.teamcity`: per PR, each track and environment with its build; `ok: false` and `why` when the last read failed.

A sub-task is in an environment only when every one of its PRs is deployed there, on every deploy track its repo has. Deploy counts sub-tasks, never PRs. A sub-task with no PR has no deploy: it is done when the tracker says so.

**Where each repo deploys from** is the user's own map, `~/.forge/config/pipelines.json`, never a guess or a match by name alone. The key is the repo's folder name:

```json
{ "<repo folder name>": [ { "server": "<TeamCity host>", "project": "<project id>", "track": "<name, when the repo has more than one>",
    "environments": { "testing": "<build configuration id>", "acceptance": "<id>", "production": "<id>" } } ] }
```

A repo with no CI/CD is `{ "<repo folder name>": { "none": true } }` (an optional `note` says why). Forge then reads no TeamCity, asks nothing, and its facts say `none`: no deploy to follow, so its sub-tasks are done when the tracker says so, like a sub-task with no PR.

`environments` is optional when exactly one build configuration of the project names each environment. When several do, the read fails as `unmapped` and says which: ask for the ids, and write them into the map, so it is asked once. The token is a TeamCity token (read, and run-build to start a waiting deploy) in the environment variable that `teamcityTokens` in `~/.forge/config/settings.json` names for its server (`{ "teamcityTokens": { "teamcity.example.com": "TEAMCITY_TOKEN" } }`), set where Claude Code starts.

Read `status`, then the first that applies:
- A fact has `ok: false`: say what it needs in one line, from `why`. `unmapped`: find it yourself first. Read the repo's docs and `.teamcity` folder, then the TeamCity projects whose VCS root URL is this repo. Exactly one project found that way: write it into the map, read again with `poll_now`, and say in one line what you added. Several, or none: ask which TeamCity server and project id the repo deploys from, with a "No deploy" choice for a repo with no CI/CD (the dialog's "Other" takes the typed ids), and write the answer into the map: `{ "none": true }` for "No deploy". `notoken`: the token variable is not set; the user sets it. `unauthorised`: TeamCity refused the token; the user replaces it. Forge never asks for the token itself. `unreachable`: say TeamCity did not answer, and stop; the mod tries again.
- A deploy failed: send the `deploy-failed` card (`${CLAUDE_PLUGIN_ROOT}/skills/forge/templates.md`: the failed step and its reason, each environment's state) and ask with "Plan a fix" (a missing piece: back to Plan) and "I'll handle it" (change nothing). Never re-run it.
- An environment is `waiting`: merged, but nobody started the deploy (its build configuration has no trigger). A finding: "Merged but not deployed: <sub-task title>", line "No deploy has started for it in <environment>.", choices "Start it" and "Leave it". On "Start it", queue that environment's build configuration from the map on the default branch, with the server's token: `curl -X POST -H "Authorization: Bearer $<token variable>" -H 'Content-Type: application/json' https://<server>/app/rest/buildQueue -d '{"buildType":{"id":"<build configuration id>"}}'`, then `poll_now` and read `status` again. Start only that one environment, once per answer: never the next one in the chain. TeamCity refusing it (403): say the token cannot start builds, and ask with "I started it" (read again) and "Leave it". Never count it as deployed.
- Something still deploys: say in one line which sub-tasks are where, and stop. The pane follows it; forge comes back at the next `/forge`, or when the mod tells the user a sub-task is live.
- Every sub-task is live in production: say so in one line. Forge goes on to Verify. Some are, others still build or merge: stop.

A project in the map with no deploy builds is a finding too: ask whether the map is right.
