import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { SwitcherOption, SwitcherProps } from './types'

export const Switcher = bySurface(terminal, desktop)
