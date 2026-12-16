import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { MeterKind, MeterProps, Segment } from './types'

export const Meter = bySurface(terminal, desktop)
