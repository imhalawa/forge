import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { ScrollAreaProps } from './types'

export const ScrollArea = bySurface(terminal, desktop)
