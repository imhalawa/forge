import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { ActionProps } from './types'

export const Action = bySurface(terminal, desktop)
