import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { TopListItem, TopListProps } from './types'

export const TopList = bySurface(terminal, desktop)
