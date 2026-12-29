import { TOKENS, type TokenName } from './theme-tokens'

export type Colors = Partial<Record<TokenName, string>>
export type Theme = { id: string; title: string; light?: Colors; dark?: Colors }
export type Mode = 'light' | 'dark'

const COLOR = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/iu
const TEXT_ON_SHEET: TokenName[] = [
  'text', 'quiet', 'link', 'add-text', 'del-text', 'you', 'keyword', 'string', 'number',
  'code-keyword', 'code-string', 'code-constant', 'code-type', 'code-tag', 'code-comment', 'code-line-number',
]
const PAIRS: [TokenName, TokenName, number][] = [
  ...TEXT_ON_SHEET.map((name): [TokenName, TokenName, number] => [name, 'sheet', 4.5]),
  ...(['chrome', 'panel', 'chosen', 'hover', 'add', 'del'] as const)
    .map((back): [TokenName, TokenName, number] => ['text', back, 4.5]),
  ['quiet', 'chrome', 4.5],
  ['quiet', 'panel', 4.5],
  ['edge', 'sheet', 3],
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

const over = (front: string, back: string): number[] => {
  const alpha = front.length > 7 ? Number.parseInt(front.slice(7), 16) / 255 : 1
  const behind = channelsOf(back)
  return channelsOf(front).map((channel, at) => channel * alpha + behind[at]! * (1 - alpha))
}

export const contrastOf = (front: string, back: string): number => {
  const [low, high] = [lightnessOf(over(front, back)), lightnessOf(channelsOf(back))].sort((one, other) => one - other)
  return (high! + 0.05) / (low! + 0.05)
}

const valueProblems = ({ id, light = {}, dark = {} }: Theme): string[] =>
  [...Object.entries(light), ...Object.entries(dark)].flatMap(([name, value]) => {
    if (!Object.hasOwn(TOKENS, name)) return [`theme ${id} names no token ${name}`]
    return isColor(value) ? [] : [`theme ${id} gives ${name} a value that is not a colour`]
  })

const contrastProblems = (theme: Theme): string[] => (['light', 'dark'] as const).flatMap(mode => {
  const colors: Record<string, string> = { ...colorsOf(theme, mode), white: '#ffffff' }
  const onButtons = (['accent', 'accent-hover'] as const).map(back => ['white', back, 4.5] as const)
  return [...PAIRS, ...onButtons].filter(([front, back, least]) => contrastOf(colors[front]!, colors[back]!) < least)
    .map(([front, back, least]) => `theme ${theme.id} has ${front} under ${least}:1 on ${back} in ${mode}`)
})

export const themeProblems = (theme: Theme): string[] => {
  const problems = valueProblems(theme)
  return problems.length > 0 ? [...new Set(problems)] : contrastProblems(theme)
}
