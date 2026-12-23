import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { FieldProps } from './types'

export const Field = bySurface(terminal, desktop)
