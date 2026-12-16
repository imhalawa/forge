import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { SearchFieldProps } from './types'

export const SearchField = bySurface(terminal, desktop)
