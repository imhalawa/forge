# Theming

## Intent

Pick between several colour themes and switch light and dark by hand, for reading comfort.
Plugins draw with Forge's design tokens, so a theme change reaches them with no work on their side.
The theme engine is part of Forge. A theme is its own kind of add-on that gives the tokens values; it is not a plugin.

## Goals

- A published list of colour tokens in the SDK: the colour variables `app.css` defines today.
- A theme names values for those tokens, for light and for dark, and can be added and removed.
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
| **A theme as data in its own folder, read by core (chosen)** | No code and no permissions; Forge can check colours and contrast. A theme can't change shapes. |
| Themes inside plugins, shown under another name | Less work, but themes would carry permissions and on/off states they don't need. |
| A CSS file per theme | More freedom, but it can't be checked and can break layouts. |

## Design

**Tokens.** The SDK exports the token names, each with what it colours and what it must be readable against.
Fluent's tokens stay mapped onto them, so a plugin may use either.

**A theme** is a folder, or a zip of one, with a `theme.json`. Forge keeps nothing else from a zip.

```json
{ "id": "warm", "name": "Warm", "version": "1.0.0", "author": { "name": "Acme" },
  "light": { "sheet": "#fbf6ec" }, "dark": { "sheet": "#221f1a" } }
```

A token a theme leaves out keeps the Forge value, so a new token never breaks a theme.

**Core** lists the themes shipped in `themes/` and the ones added to `<forge folder>/core/themes/`,
and installs and removes added ones. A theme that names an unknown token, gives a value that is not a plain colour,
or falls below the contrast limits is refused with the reason.
A theme on disk that no longer passes is listed with that reason and cannot be picked.
`forge` and the shipped ids cannot be taken; adding an id that was added before replaces it.

**Applying.** The page sets each token on the root element as `light-dark(light, dark)`.
The chosen values are kept in the browser and applied before the first draw.
When the chosen theme is removed, the page goes back to Forge.

**Toolbar.** The theme menu lists the themes, "Follow system light and dark", "Add a theme" and,
for added themes, "Remove a theme". A Fluent switch with sun and moon icons sets the mode.

**Code and plugins.** `shell.useTheme()` gives the mode and the token values to the few places that need them in code.
The review editor builds its Monaco theme from the tokens. No plugin can bring a theme.

**Themes shipped.** Forge, the default, stays in the page. High contrast and Warm are folders in `themes/`.
