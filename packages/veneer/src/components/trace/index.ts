import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { TraceEntry, TraceKind, TraceProps } from './types'

export const Trace = bySurface(terminal, desktop)
