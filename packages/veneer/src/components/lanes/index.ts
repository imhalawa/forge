import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { LanePoint, LaneRole, LanesProps, LaneSpan } from './types'

export const Lanes = bySurface(terminal, desktop)
