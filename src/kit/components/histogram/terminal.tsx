import { histogramPlot } from '../../shared/charts'
import { terminalPlot } from '../../shared/plot'
import type { Surface } from '../../surface'
import type { HistogramProps } from './types'

export const terminal = (k: Surface, p: HistogramProps) => terminalPlot(k, histogramPlot(p), 'sum')
