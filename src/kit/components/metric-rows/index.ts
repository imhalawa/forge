import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { MetricCount, MetricRow, MetricRowsProps, MetricTrend } from './types'

export const MetricRows = bySurface(terminal, desktop)
