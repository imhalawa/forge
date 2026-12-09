import { LIGHT, type Theme } from './tokens'

const PRESS = '#0969DA'

// The elements one surface offers, and whether it is the desktop: SVG there, symbols and letter keys in the terminal.
export type Surface = ReturnType<typeof surfaceOf>

// `letters` maps a control's key to the letter that presses it in the terminal; `theme` overrides LIGHT's roles.
export function surfaceOf(ui: any, surface: string, letters: Record<string, string> = {}, theme: Partial<Theme> = {}) {
  const { Box, Text, Button, Link } = ui
  const Svg = 'Svg' in ui && surface !== 'terminal' ? ui.Svg : undefined
  const Select = 'Select' in ui && surface !== 'terminal' ? ui.Select : undefined
  const Input = 'Input' in ui ? ui.Input : undefined
  const desktop = Boolean(Svg)
  // Letter keys belong to the keyboard-driven terminal; on the desktop their badges only add noise.
  const hotkey = (key: string) => (desktop ? undefined : letters[key])
  // The terminal draws a plain Button as bare text; blue and underlined, it reads as pressable next to the row's own text.
  const pressable = (label: string) => Text({ color: PRESS, underline: true, children: label })
  return { Box, Text, Button, Link, Svg, Select, Input, desktop, hotkey, pressable, theme: { ...LIGHT, ...theme } as Theme }
}
