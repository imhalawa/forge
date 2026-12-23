import { ICONS } from './icons'
import { SHAPES } from './marks/shapes'
import { mergeTokens, type Breakpoint, type Density, type TokenOverrides } from './tokens'

export type Options = {
  letters?: Record<string, string>
  tokens?: TokenOverrides
  icons?: Record<string, string>
  columns?: number
  density?: Density
  /** Absent, Button takes only Claude Code's `ButtonProps`: no `fill`, `pressed`, `group`, `onDismiss` or `role`; children are Text, or a card of Box and Svg. */
  richButton?: boolean
}

const HOST_BUTTON = ['key', 'label', 'hotkey', 'action', 'plain', 'dimColor', 'variant', 'role', 'autoFocus', 'hover', 'onPress']

function textOnly(node: any): any[] {
  if (node === null || node === undefined || typeof node === 'boolean') return []
  if (Array.isArray(node)) return node.flatMap(textOnly)
  if (typeof node !== 'object') return [node]
  if (node.type === 'Text') return [node]
  return textOnly(node.props?.children ?? node.children)
}

export const isCard = (node: any, shapes: unknown[]): boolean => {
  if (!node || typeof node !== 'object') return false
  if (Array.isArray(node)) return node.some(n => isCard(n, shapes))
  return shapes.includes(node.type) || node.type === 'Box' || node.type === 'Svg' || isCard(node.props?.children ?? node.children, shapes)
}

function hostButton(Button: any, shapes: unknown[]) {
  return (props: any) => {
    const { children, ...rest } = props
    const kept = Object.fromEntries(Object.entries(rest).filter(([k, v]) => HOST_BUTTON.includes(k) && v !== undefined && !(k === 'role' && v !== 'dismiss')))
    return <Button {...kept}>{isCard(children, shapes) ? children : textOnly(children)}</Button>
  }
}

export type Surface = ReturnType<typeof surfaceOf>

export type SurfaceName = 'desktop' | 'terminal' | 'mobile' | 'vscode'

export function surfaceOf(ui: any, surface: SurfaceName, options: Options = {}) {
  const { Box, Text, Link, Markdown, Code, Client } = ui
  const Button = options.richButton ? ui.Button : hostButton(ui.Button, [ui.Box, ui.Svg])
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
    Box, Text, Button, Link, Input, Select, Svg, Markdown, Code, Client,
    can, tokens, breakpoint, columns: c ?? wide, icons: { ...ICONS, ...options.icons } as Record<string, string>, shapes: SHAPES, hotkey,
  }
}
