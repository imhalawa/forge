import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { StatusState, StatusTimelineProps } from './types'

export const StatusTimeline = bySurface(terminal, desktop)
