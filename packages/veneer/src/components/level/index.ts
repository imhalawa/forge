import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { LevelProps } from './types'

export const Level = bySurface(terminal, desktop)
