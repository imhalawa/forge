import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { GaugeProps } from './types'

export const Gauge = bySurface(terminal, desktop)
