# Theming

## Intent

Pick between several colour themes and switch light and dark by hand, for reading comfort.
Plugins draw with Forge's design tokens, so a theme change reaches them with no work on their side.
Theme providers are plugins that give the tokens values.

## Goals

- A published list of colour tokens in the SDK: the colour variables `app.css` defines today.
- A plugin contributes themes by naming values for those tokens, for light and for dark.
- A theme menu and a light and dark switch in the toolbar, remembered over a reload.
- The code editor follows the theme and the mode.

## Non-goals

- Themes that change spacing, sizes, fonts or layout.
- Themes that ship CSS.
- A theme editor in Forge.

## Constraints

- Text stays at 4.5:1 or better, lines and icons at 3:1, in both modes of every theme.
- Plugin stylesheets already may not hold colour literals (`stylesheet-checks.ts`); that stays.
- No flash of the default theme on reload.

## Approaches

| Approach | Trade-off |
|---|---|
| **Token values in the plugin manifest (chosen)** | Data only, so Forge can check names, colours and contrast. A theme can't change shapes. |
| A CSS file per theme that overrides the variables | More freedom, but it can't be checked and can break layouts. |
| A Fluent theme object per theme | The page's own variables and the code editor would not follow it. |

## Design

**Tokens.** The SDK exports the token names, each with what it colours and what it must be readable against.
Fluent's tokens stay mapped onto them, so a plugin may use either.

**Manifest.**

```json
{ "contributes": { "themes": [
  { "id": "warm", "title": "Warm", "light": { "sheet": "#fbf6ec" }, "dark": { "sheet": "#221f1a" } }
] } }
```

A token a theme leaves out keeps the Forge value, so a new token never breaks a theme.

**Checks.** Core refuses a plugin, with the reason, when a theme names an unknown token,
gives a value that is not a plain colour, or falls below the contrast limits once filled in with the Forge values.

**Applying.** The page sets each token on the root element as `light-dark(light, dark)`.
The chosen values are kept in the browser and applied before the first draw.
When the providing plugin is switched off or removed, the page goes back to Forge.

**Mode.** A Fluent switch with sun and moon icons. It follows the system until first flipped;
the theme menu has "Follow system" to go back. The mode sets `color-scheme` on the root.

**Code and plugins.** `shell.useTheme()` gives the mode and the token values to the few places that need them in code,
replacing the direct `prefers-color-scheme` reads. The review editor builds its Monaco theme from the tokens
instead of the colours written in `editor-setup.ts`.

**Themes shipped.** Forge, the default, stays in the page. A `themes` plugin adds High contrast and Warm,
using the same manifest any other provider uses.

## Left to the builder

The exact token list and contrast pairs, the colours of the two shipped themes, and the file split.
