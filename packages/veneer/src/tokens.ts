export const PALETTE = {
  white: '#FFFFFF', paper: '#F6F5F1', stone: '#ECEAE4', mist: '#F2F1EE', line: '#DDDAD3', gray: '#5E5D57',
  accent: '#2B2A27', clay: '#A8502F', clayTint: '#F6E9E3', red: '#C23A50', redTint: '#FBEDEE',
  amber: '#926600', purple: '#8250DF', green: '#267A37', steel: '#8F8C84', blue: '#1D5FB8',
} as const

export type ColorRole =
  | 'text' | 'muted' | 'accent' | 'info' | 'success' | 'danger' | 'warning' | 'merged' | 'brand' | 'border' | 'borderStrong'
  | 'brandFill' | 'surface' | 'panel' | 'bar' | 'chip' | 'hover' | 'dangerFill' | 'successFill' | 'dangerMark' | 'successMark'

export type Tone = 'danger' | 'warning' | 'success' | 'info' | 'muted'

export type Emphasis = 'outline' | 'plain' | 'count'

export type Density = 'compact' | 'comfortable'

export type Breakpoint = 'narrow' | 'medium' | 'wide'

// shortcut: plain string, as the `claude-code` types don't resolve in this repo; use its `Color` and `TextProps` once they do.
type Color = string
type TextStyle = Record<string, string | number | boolean>
type Step = number | 'xs' | 'sm' | 'md' | 'lg' | 'xl'

export type Tokens = {
  color: Record<ColorRole, Color>
  // SVG markup needs hex: mods cannot read the active theme.
  ink: Record<ColorRole, string>
  tone: Record<Tone, { text: ColorRole }>
  space: { gap: Step; inset: Step; insetX: Step; insetY: Step; indent: number; track: number; mark: number }
  size: { icon: number; control: number; pad: number; gap: number; rule: number; stroke: number; edge: number; divider: number; guide: number; bar: { width: number; height: number; cells: number }; breakpoint: { medium: number; wide: number } }
  type: { body: TextStyle; strong: TextStyle; title: TextStyle; label: TextStyle; caption: TextStyle; meta: TextStyle; code: TextStyle }
}

export type TokenOverrides = { [G in keyof Tokens]?: Partial<Tokens[G]> }

const INK: Record<ColorRole, string> = {
  text: '#1F1E1D', muted: PALETTE.gray, accent: PALETTE.accent, info: PALETTE.blue, success: PALETTE.green, danger: PALETTE.red,
  warning: PALETTE.amber, merged: PALETTE.purple, brand: PALETTE.clay, brandFill: PALETTE.clayTint, border: PALETTE.line, borderStrong: PALETTE.steel,
  surface: PALETTE.white, panel: PALETTE.paper, bar: PALETTE.stone, chip: PALETTE.mist,
  hover: '#F8F7F4', dangerFill: PALETTE.redTint, successFill: '#E6F4EA', dangerMark: '#F5C6CC', successMark: '#B5DFC2',
}

const SPACE: Record<Density, Tokens['space']> = {
  compact: { gap: 'sm', inset: 'sm', insetX: 'xs', insetY: 'xs', indent: 2, track: 0.25, mark: 0.125 },
  comfortable: { gap: 'md', inset: 'md', insetX: 'sm', insetY: 'sm', indent: 2, track: 0.25, mark: 0.125 },
}

export const TOKENS: Tokens = {
  color: {
    ...INK,
    text: 'text', muted: 'inactive', accent: 'suggestion', success: 'success', danger: 'error', warning: 'warning', merged: 'merged', brand: 'claude',
    dangerFill: 'diffRemovedDimmed', successFill: 'diffAddedDimmed', dangerMark: 'diffRemovedWord', successMark: 'diffAddedWord',
  },
  ink: INK,
  tone: {
    danger: { text: 'danger' },
    warning: { text: 'warning' },
    success: { text: 'success' },
    info: { text: 'accent' },
    muted: { text: 'muted' },
  },
  space: SPACE.compact,
  size: { icon: 16, control: 2 / 18, pad: 8, gap: 8, rule: 1, stroke: 1.25, edge: 3, divider: 18, guide: 400, bar: { width: 40, height: 6, cells: 10 }, breakpoint: { medium: 60, wide: 100 } },
  type: {
    body: {}, strong: { weight: 'medium' }, title: { weight: 'medium' }, label: { size: 'caption', weight: 'medium' },
    caption: { size: 'caption' }, meta: { dimColor: true, tabular: true }, code: { mono: true },
  },
}

export function mergeTokens(over: TokenOverrides = {}, density: Density = 'compact'): Tokens {
  const base = { ...TOKENS, space: SPACE[density] }
  const merged = Object.fromEntries(Object.entries(base).map(([g, v]) => [g, { ...v, ...over[g as keyof Tokens] }])) as Tokens
  const hex = Object.entries(over.color ?? {}).filter(([, v]) => typeof v === 'string' && v.startsWith('#'))
  merged.ink = { ...TOKENS.ink, ...Object.fromEntries(hex), ...over.ink }
  return merged
}
