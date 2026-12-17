export const PALETTE = {
  white: '#FFFFFF', paper: '#F6F5F1', stone: '#ECEAE4', mist: '#F2F1EE', line: '#DDDAD3', gray: '#5E5D57',
  accent: '#2B2A27', accentTint: '#F0EEE9', clay: '#A8502F', clayTint: '#F6E9E3', red: '#C23A50', redTint: '#FBEDEE',
  amber: '#926600', amberTint: '#FBF5E6', green: '#267A37', steel: '#8F8C84', blue: '#1D5FB8',
} as const

// Fill roles (panel … onFill) are retired: Veneer parts draw no backgrounds, except the `count` chip's `brandFill`. They stay for mods that still use them.
// Roles, not colors. `color` holds host theme keys where one exists, so a theme set with $.theme.set restyles veneer.
export type ColorRole =
  | 'text' | 'muted' | 'accent' | 'info' | 'success' | 'danger' | 'warning' | 'brand' | 'border' | 'borderStrong'
  | 'brandFill' | 'surface' | 'panel' | 'bar' | 'chip' | 'selection' | 'hover' | 'dangerFill' | 'warningFill' | 'successFill' | 'onFill'

export type Tone = 'danger' | 'warning' | 'success' | 'info' | 'muted'

/** How loud a toned part is: `outline` (default) borders it in the tone, `plain` colors the text only, `count` is the one tinted chip: brand text on a light brand tint, for numbers. `soft` and `solid` are retired (no fills) and draw as `outline`. */
export type Emphasis = 'outline' | 'plain' | 'count'

/** `compact` for dense developer tools, `comfortable` for consumer screens. */
export type Density = 'compact' | 'comfortable'

/** Room across the site, from `viewport.columns`: below `size.breakpoint.medium` is narrow, from `size.breakpoint.wide` wide. */
export type Breakpoint = 'narrow' | 'medium' | 'wide'

// shortcut: plain string, as the `claude-code` types don't resolve in this repo; use its `Color` and `TextProps` once they do.
type Color = string
type TextStyle = Record<string, string | number | boolean>
type Step = number | 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export type Tokens = {
  color: Record<ColorRole, Color>
  // Svg is drawn as an isolated image and mods can't read the active theme, so SVG markup needs hex.
  ink: Record<ColorRole, string>
  tone: Record<Tone, { text: ColorRole; fill: ColorRole }>
  space: { gap: Step; inset: Step; insetX: Step; insetY: Step; indent: number; track: number; mark: number }
  size: { icon: number; /** Vertical padding, in lines, that makes every bordered control 24px: chips, switcher, actions, dropdown, search. */ control: number; rule: number; edge: number; divider: number; guide: number; bar: { width: number; height: number; cells: number }; breakpoint: { medium: number; wide: number } }
  type: { body: TextStyle; strong: TextStyle; title: TextStyle; label: TextStyle; caption: TextStyle; meta: TextStyle; code: TextStyle }
}

export type TokenOverrides = { [G in keyof Tokens]?: Partial<Tokens[G]> }

const INK: Record<ColorRole, string> = {
  text: '#1F1E1D', muted: PALETTE.gray, accent: PALETTE.accent, info: PALETTE.blue, success: PALETTE.green, danger: PALETTE.red,
  warning: PALETTE.amber, brand: PALETTE.clay, brandFill: PALETTE.clayTint, border: PALETTE.line, borderStrong: PALETTE.steel,
  surface: PALETTE.white, panel: PALETTE.paper, bar: PALETTE.stone, chip: PALETTE.mist, selection: PALETTE.accentTint,
  hover: '#F8F7F4', dangerFill: PALETTE.redTint, warningFill: PALETTE.amberTint, successFill: '#E6F4EA', onFill: PALETTE.white,
}

const SPACE: Record<Density, Tokens['space']> = {
  compact: { gap: 'sm', inset: 'sm', insetX: 'xs', insetY: 'xs', indent: 2, track: 0.25, mark: 0.125 },
  comfortable: { gap: 'md', inset: 'md', insetX: 'sm', insetY: 'sm', indent: 2, track: 0.25, mark: 0.125 },
}

export const TOKENS: Tokens = {
  color: {
    ...INK,
    text: 'text', muted: 'inactive', accent: 'suggestion', success: 'success', danger: 'error', warning: 'warning', brand: 'claude',
    dangerFill: 'diffRemovedDimmed', successFill: 'diffAddedDimmed',
  },
  ink: INK,
  tone: {
    danger: { text: 'danger', fill: 'dangerFill' },
    warning: { text: 'warning', fill: 'warningFill' },
    success: { text: 'success', fill: 'successFill' },
    info: { text: 'accent', fill: 'selection' },
    muted: { text: 'muted', fill: 'chip' },
  },
  space: SPACE.compact,
  size: { icon: 16, control: 2 / 18, rule: 1, edge: 3, divider: 18, guide: 400, bar: { width: 40, height: 6, cells: 10 }, breakpoint: { medium: 60, wide: 100 } },
  type: {
    body: {}, strong: { weight: 'bold' }, title: { weight: 'semibold' }, label: { size: 'caption', weight: 'semibold' },
    caption: { size: 'caption' }, meta: { dimColor: true, tabular: true }, code: { mono: true },
  },
}

export function mergeTokens(over: TokenOverrides = {}, density: Density = 'compact'): Tokens {
  const base = { ...TOKENS, space: SPACE[density] }
  const merged = Object.fromEntries(Object.entries(base).map(([g, v]) => [g, { ...v, ...over[g as keyof Tokens] }])) as Tokens
  // A hex color override is a real color, so SVG parts take it too; an explicit ink override still wins.
  const hex = Object.entries(over.color ?? {}).filter(([, v]) => typeof v === 'string' && v.startsWith('#'))
  merged.ink = { ...TOKENS.ink, ...Object.fromEntries(hex), ...over.ink }
  return merged
}
