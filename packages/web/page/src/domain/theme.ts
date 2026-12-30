import { colorsOf, type Theme, themeProblems } from '@imhalawa/forge-sdk/theme-checks'
import { toFailure } from './failure'

export type Mode = 'system' | 'light' | 'dark'

const isColors = (value: unknown): boolean =>
  value === undefined || (typeof value === 'object' && value !== null && !Array.isArray(value))

export const modeOf = (value: unknown): Mode => (value === 'light' || value === 'dark' ? value : 'system')

export const savedThemeOf = (value: unknown): Theme | undefined => {
  const theme = value as Theme | undefined
  if (typeof theme?.id !== 'string' || typeof theme.name !== 'string') return undefined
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
  chosen: Theme | undefined, offered: (Theme & { problem?: string })[] | undefined,
): { theme: Theme | undefined } | undefined => {
  if (!chosen || !offered) return undefined
  const theme = offered.find(one => one.id === chosen.id)
  if (theme?.problem) return undefined
  return JSON.stringify(theme) === JSON.stringify(chosen) ? undefined : { theme }
}

export const problemAfter = async (
  work: () => Promise<unknown>, reload: () => Promise<void>,
): Promise<string | undefined> => {
  try {
    await work()
    await reload()
    return undefined
  } catch (error) {
    return toFailure(error).message
  }
}
