# Skills and highlight to chat

## Intent
Your own skills are usable from Forge, plugins can point at one you chose, and you can show the active agent exactly what you mean by highlighting it.

## Goals
- Forge lists the skills on your machine: personal skills and those of installed Claude plugins, each with a name and description.
- A plugin marks a setting as a skill (`review`: "Code review"). You pick a skill for it in that plugin's settings. When the plugin starts an agent for that job it sends `/name`. Empty keeps today's behaviour.
- Typing `/` in chat lists every skill and the session's commands, with descriptions.
- Selecting text anywhere on the page shows "Add to chat". The text joins the active agent's draft with where it came from (page, or file and line) and is sent only when you send.

## Non-goals
- A separate hooks registry, editing skills in Forge, slots no plugin asks for.

## Constraints
- The web page names no plugin: what it needs comes from manifests.
- Existing `/` commands, comments and editor selection keep working.

## Approaches
1. A skill format on a plugin's existing settings (picked): reuses the settings form and storage.
2. Skill slots declared in the manifest with their own picker: a second way to configure plugins.

## Left to the builder
Where the skill scan lives, how the settings form gets the list, the button's placement.
