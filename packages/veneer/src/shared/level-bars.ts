import type { LevelProps } from '../components/level/types'

export const bars = (p: Pick<LevelProps, 'filled' | 'of'>) => {
  const of = Math.max(1, Math.floor(p.of))
  return { of, filled: Math.min(of, Math.max(0, Math.floor(p.filled))) }
}
