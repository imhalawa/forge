import type { ViewProps } from '@imhalawa/forge-web/ui'

type Colors = ReturnType<ViewProps['shell']['useTheme']>['colors']

export const themeOf = (colors: Colors) => ({
  background: colors.sheet,
  foreground: colors.text,
  cursor: colors.text,
  cursorAccent: colors.sheet,
  selectionBackground: colors.chosen,
  selectionForeground: colors.text,
  black: colors['code-text'],
  red: colors['del-text'],
  green: colors['add-text'],
  yellow: colors.you,
  blue: colors.link,
  magenta: colors.keyword,
  cyan: colors['code-constant'],
  white: colors.quiet,
  brightBlack: colors.rule,
  brightRed: colors['code-keyword'],
  brightGreen: colors['code-tag'],
  brightYellow: colors.you,
  brightBlue: colors['accent-hover'],
  brightMagenta: colors['code-type'],
  brightCyan: colors['code-string'],
  brightWhite: colors.text,
})
