import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { DropdownOption, DropdownProps } from './types'

export const Dropdown = bySurface(terminal, desktop)
