import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { TreeRowProps } from './types'

export const TreeRow = bySurface(terminal, desktop)
