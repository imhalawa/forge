import { TOKENS, type TokenName } from './theme-tokens'

export type Colors = Partial<Record<TokenName, string>>
export type Theme = { id: string; name: string; light?: Colors; dark?: Colors }
export type Mode = 'light' | 'dark'
export type Author = {
  name: string
  url?: string
}
export type ListedTheme = Theme & {
  version: string
  author: Author
  isBuiltIn: boolean
  problem?: string
}

const COLOR = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/iu
type Pair = [front: TokenName | 'white', back: TokenName[], least: number]

const CODE: TokenName[] = [
  'code-text', 'code-keyword', 'code-string', 'code-constant', 'code-type', 'code-tag', 'code-comment', 'code-regexp',
]
const TEXT_ON_SHEET: TokenName[] = [
  'text', 'quiet', 'link', 'add-text', 'del-text', 'you', 'keyword', 'string', 'number', 'code-line-number', ...CODE,
]
const DIFF_LINES: TokenName[][] = (['add', 'del'] as const).flatMap(side =>
  [[`diff-${side}-line`], [`diff-${side}-line`, `diff-${side}-word`]] as TokenName[][])
const ROWS: TokenName[] = ['chosen', 'hover']

const on = (fronts: TokenName[], backs: TokenName[][], least: number): Pair[] =>
  backs.flatMap(back => fronts.map((front): Pair => [front, back, least]))

const PAIRS: Pair[] = [
  ...on(TEXT_ON_SHEET, [['sheet']], 4.5),
  ...on(CODE, DIFF_LINES, 4.5),
  ...on(['code-line-number'], [['diff-add-gutter'], ['diff-del-gutter']], 4.5),
  ...on(['text'], [['chrome'], ['panel'], ['chosen'], ['hover'], ['add'], ['del']], 4.5),
  ...on(['quiet'], [['chrome'], ['panel'], ...ROWS.map(row => [row])], 4.5),
  ...on(['add-text', 'del-text', 'link'], ROWS.map(row => [row]), 4.5),
  ...on(['del-text'], [['chrome'], ['del']], 4.5),
  ...on(['add-text'], [['chrome'], ['add']], 4.5),
  ['white', ['accent'], 4.5],
  ['white', ['accent-hover'], 4.5],
  ...on(['edge'], [['sheet']], 3),
  ...on(['rule'], [['sheet'], ['chrome']], 3),
]
const SOLID: TokenName[] = [
  'sheet', 'chrome', 'panel', 'chosen', 'hover', 'add', 'del', 'accent', 'accent-hover',
]

export const isColor = (value: unknown): value is string => typeof value === 'string' && COLOR.test(value)

export const colorsOf = (theme: Theme | undefined, mode: Mode): Record<TokenName, string> => {
  const forge = Object.entries(TOKENS).map(([name, value]) => [name, value[mode]])
  return { ...Object.fromEntries(forge), ...theme?.[mode] } as Record<TokenName, string>
}

const channelsOf = (color: string): number[] =>
  [1, 3, 5].map(at => Number.parseInt(color.slice(at, at + 2), 16))

const lightnessOf = (channels: number[]): number => {
  const [red, green, blue] = channels.map(channel => {
    const share = channel / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
}

const over = (front: string, behind: number[]): number[] => {
  const alpha = front.length > 7 ? Number.parseInt(front.slice(7), 16) / 255 : 1
  return channelsOf(front).map((channel, at) => channel * alpha + behind[at]! * (1 - alpha))
}

const ratioOf = (front: number[], back: number[]): number => {
  const [low, high] = [lightnessOf(front), lightnessOf(back)].sort((one, other) => one - other)
  return (high! + 0.05) / (low! + 0.05)
}

export const contrastOf = (front: string, back: string): number =>
  ratioOf(over(front, channelsOf(back)), channelsOf(back))

const flattened = (colors: Record<string, string>, layers: TokenName[]): number[] =>
  layers.reduce((behind, layer) => over(colors[layer]!, behind), channelsOf(colors.sheet!))

const valueProblems = ({ id, light = {}, dark = {} }: Theme): string[] =>
  [...Object.entries(light), ...Object.entries(dark)].flatMap(([name, value]) => {
    if (!Object.hasOwn(TOKENS, name)) return [`theme ${id} names no token ${name}`]
    if (!isColor(value)) return [`theme ${id} gives ${name} a value that is not a colour`]
    const isSeeThrough = value.length > 7 && SOLID.includes(name as TokenName)
    return isSeeThrough ? [`theme ${id} gives ${name} a see-through colour`] : []
  })

const contrastProblems = (theme: Theme): string[] => (['light', 'dark'] as const).flatMap(mode => {
  const colors: Record<string, string> = { ...colorsOf(theme, mode), white: '#ffffff' }
  const isLow = ([front, back, least]: Pair): boolean => {
    const behind = flattened(colors, back)
    return ratioOf(over(colors[front]!, behind), behind) < least
  }
  return PAIRS.filter(isLow).map(([front, back, least]) =>
    `theme ${theme.id} has ${front} under ${least}:1 on ${back.at(-1)} in ${mode}`)
})

export const themeProblems = (theme: Theme): string[] => {
  const problems = valueProblems(theme)
  return problems.length > 0 ? [...new Set(problems)] : contrastProblems(theme)
}
