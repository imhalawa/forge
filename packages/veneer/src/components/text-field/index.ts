import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { TextFieldProps } from './types'

export const TextField = bySurface(terminal, desktop)
