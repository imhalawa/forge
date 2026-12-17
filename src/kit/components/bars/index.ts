import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { BarsProps } from './types'

export const Bars = bySurface(terminal, desktop)
