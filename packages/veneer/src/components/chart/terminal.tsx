import { chartPlot } from '../../shared/charts'
import { terminalPlot } from '../../shared/plot'
import type { Surface } from '../../surface'
import type { ChartProps } from './types'

export const terminal = (k: Surface, p: ChartProps) => terminalPlot(k, chartPlot(p), 'max')
