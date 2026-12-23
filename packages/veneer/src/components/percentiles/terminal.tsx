import { percentilesPlot } from '../../shared/charts'
import { terminalPlot } from '../../shared/plot'
import type { Surface } from '../../surface'
import type { PercentilesProps } from './types'

export const terminal = (k: Surface, p: PercentilesProps) => terminalPlot(k, percentilesPlot(p), 'max')
