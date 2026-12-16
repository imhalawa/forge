import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { IconButtonProps } from './types'

export const IconButton = bySurface(terminal, desktop)
