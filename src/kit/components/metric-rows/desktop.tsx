import { metricRows } from '../../shared/metric-rows'
import type { Surface } from '../../surface'
import type { MetricRowsProps } from './types'

export const desktop = (k: Surface, p: MetricRowsProps) => metricRows(k, p)
