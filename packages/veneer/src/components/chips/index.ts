import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { Chip, ChipsProps } from './types'

export const Chips = bySurface(terminal, desktop)
