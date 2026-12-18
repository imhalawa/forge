import { percentilesPlot } from '../../shared/charts'
import { desktopPlot } from '../../shared/plot'
import type { Surface } from '../../surface'
import type { PercentilesProps } from './types'

export const desktop = (k: Surface, p: PercentilesProps) => desktopPlot(k, { ...percentilesPlot(p), bars: [] })
