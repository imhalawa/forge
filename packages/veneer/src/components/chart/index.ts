import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { ChartProps } from './types'

export const Chart = bySurface(terminal, desktop)
