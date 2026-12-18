import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { PercentileSeries, PercentilesProps } from './types'

export const Percentiles = bySurface(terminal, desktop)
