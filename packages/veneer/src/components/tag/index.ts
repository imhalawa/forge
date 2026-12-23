import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { TagProps } from './types'

export const Tag = bySurface(terminal, desktop)
