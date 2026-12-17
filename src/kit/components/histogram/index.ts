import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { HistogramProps } from './types'

export const Histogram = bySurface(terminal, desktop)
