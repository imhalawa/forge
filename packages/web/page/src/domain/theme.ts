import { colorsOf, type Theme, themeProblems } from '@imhalawa/forge-sdk/theme-checks'

export type Mode = 'system' | 'light' | 'dark'
export type ChosenTheme = Theme & { key: string; plugin: string }

type Plugin = { id: string; isOn: boolean; state: string }

const isAway = ({ isOn, state }: Plugin): boolean => isOn && state !== 'running'

const isColors = (value: unknown): boolean =>
  value === undefined || (typeof value === 'object' && value !== null && !Array.isArray(value))

export const modeOf = (value: unknown): Mode => (value === 'light' || value === 'dark' ? value : 'system')

export const savedThemeOf = (value: unknown): ChosenTheme | undefined => {
  const theme = value as ChosenTheme | undefined
  if (typeof theme?.key !== 'string' || typeof theme.id !== 'string') return undefined
  if (!isColors(theme.light) || !isColors(theme.dark)) return undefined
  return themeProblems(theme).length === 0 ? theme : undefined
}

export const rootStyleOf = (theme: Theme | undefined, mode: Mode): Record<string, string> => {
  const light = colorsOf(theme, 'light')
  const dark = colorsOf(theme, 'dark')
  const tokens = Object.entries(light)
    .map(([name, color]) => [`--${name}`, `light-dark(${color}, ${dark[name as keyof typeof dark]})`])
  return { ...Object.fromEntries(tokens), 'color-scheme': mode === 'system' ? 'light dark' : mode }
}

export const staleTheme = (
  chosen: ChosenTheme | undefined, offered: ChosenTheme[], plugins: Plugin[],
): { theme: ChosenTheme | undefined } | undefined => {
  if (!chosen) return undefined
  const theme = offered.find(one => one.key === chosen.key)
  if (!theme && plugins.some(plugin => plugin.id === chosen.plugin && isAway(plugin))) return undefined
  return JSON.stringify(theme) === JSON.stringify(chosen) ? undefined : { theme }
}
