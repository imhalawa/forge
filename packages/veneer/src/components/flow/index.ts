import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { FlowProps, FlowStep } from './types'

export const Flow = bySurface(terminal, desktop)
