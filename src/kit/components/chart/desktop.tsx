import { chartPlot } from '../../shared/charts'
import { desktopPlot } from '../../shared/plot'
import type { Surface } from '../../surface'
import type { ChartProps } from './types'

export const desktop = (k: Surface, p: ChartProps) => desktopPlot(k, chartPlot(p))
