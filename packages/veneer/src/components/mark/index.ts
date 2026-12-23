import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { MarkProps, MarkState } from './types'

export const Mark = bySurface(terminal, desktop)
