import { ICONS } from './icons'
import { mergeTokens, type Breakpoint, type Density, type TokenOverrides } from './tokens'

export type Options = {
  letters?: Record<string, string>
  tokens?: TokenOverrides
  icons?: Record<string, string>
  /** `e.viewport?.columns` of the render event: parts change layout with it. Absent, every part draws wide. */
  columns?: number
  density?: Density
  /** The host draws Button's extras (`fill`, `pressed`, `expanded`, `group`, `onDismiss`, any `role`, and non-Text children), as Storybook's adapter does. Absent, Button takes only what Claude Code's `ButtonProps` have. */
  richButton?: boolean
}

const HOST_BUTTON = ['key', 'label', 'hotkey', 'action', 'plain', 'dimColor', 'variant', 'role', 'autoFocus', 'hover', 'onPress']

/** Text and strings under `node`, any wrapper dropped: a host Button's children can only be those. */
function textOnly(node: any): any[] {
  if (node === null || node === undefined || typeof node === 'boolean') return []
  if (Array.isArray(node)) return node.flatMap(textOnly)
  if (typeof node !== 'object') return [node]
  if (node.type === 'Text') return [node]
  return textOnly(node.props?.children ?? node.children)
}

/** A Button with only the props and children Claude Code's host accepts; a refused one draws nothing. */
function hostButton(Button: any) {
  return (props: any) => {
    const { children, ...rest } = props
    const kept = Object.fromEntries(Object.entries(rest).filter(([k, v]) => HOST_BUTTON.includes(k) && v !== undefined && !(k === 'role' && v !== 'dismiss')))
    return <Button {...kept}>{textOnly(children)}</Button>
  }
}

export type Surface = ReturnType<typeof surfaceOf>

export function surfaceOf(ui: any, surface: string, options: Options = {}) {
  const { Box, Text, Link, Markdown, Code } = ui
  const Button = options.richButton ? ui.Button : hostButton(ui.Button)
  const draw = 'Svg' in ui && surface !== 'terminal'
  const can = { draw, hover: draw && surface !== 'mobile' }
  const Svg = draw ? ui.Svg : undefined
  const Select = 'Select' in ui && surface !== 'terminal' ? ui.Select : undefined
  const Input = 'Input' in ui ? ui.Input : undefined
  const letters = options.letters ?? {}
  const hotkey = (id: string) => (draw ? undefined : letters[id])
  const tokens = mergeTokens(options.tokens, options.density)
  const { medium, wide } = tokens.size.breakpoint
  const c = options.columns
  const breakpoint: Breakpoint = c === undefined || c >= wide ? 'wide' : c >= medium ? 'medium' : 'narrow'
  return {
    Box, Text, Button, Link, Input, Select, Svg, Markdown, Code,
    can, tokens, breakpoint, icons: { ...ICONS, ...options.icons } as Record<string, string>, hotkey,
  }
}
