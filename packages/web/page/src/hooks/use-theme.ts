import { colorsOf } from '@imhalawa/forge-sdk/theme-checks'
import { useMemo } from 'react'

import { modeOf, savedThemeOf } from '../domain/theme'
import { useKept } from './use-kept'
import { useMedia } from './use-media'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export const useTheme = () => {
  const [keptTheme, keepTheme] = useKept<unknown>('theme', null)
  const [keptMode, keepMode] = useKept<unknown>('mode', 'system')
  const isSystemDark = useMedia(DARK_QUERY)
  const chosen = useMemo(() => savedThemeOf(keptTheme), [keptTheme])
  const saved = modeOf(keptMode)
  const mode = saved === 'system' ? (isSystemDark ? 'dark' as const : 'light' as const) : saved
  const colors = useMemo(() => colorsOf(chosen, mode), [chosen, mode])
  return { mode, saved, chosen, colors, keepTheme, keepMode }
}
