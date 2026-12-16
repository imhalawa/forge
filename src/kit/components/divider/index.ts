import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { DividerProps } from './types'

export const Divider = bySurface(terminal, desktop)
