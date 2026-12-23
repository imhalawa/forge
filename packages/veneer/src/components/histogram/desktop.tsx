import { histogramPlot } from '../../shared/charts'
import { desktopPlot } from '../../shared/plot'
import type { Surface } from '../../surface'
import type { HistogramProps } from './types'

export const desktop = (k: Surface, p: HistogramProps) => desktopPlot(k, histogramPlot(p))
