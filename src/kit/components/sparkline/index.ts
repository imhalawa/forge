import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { SparklineProps } from './types'

export const Sparkline = bySurface(terminal, desktop)
