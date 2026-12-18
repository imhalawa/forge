import { metricRows } from '../../shared/metric-rows'
import type { Surface } from '../../surface'
import type { MetricRowsProps } from './types'

export const terminal = (k: Surface, p: MetricRowsProps) => metricRows(k, p)
