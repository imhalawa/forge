import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { DiffComment, DiffFile, DiffMessage, DiffProps, DiffSide, DiffView } from './types'

export const Diff = bySurface(terminal, desktop)
