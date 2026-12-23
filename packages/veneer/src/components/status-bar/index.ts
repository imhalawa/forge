import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { StatusItem, StatusBarProps } from './types'

export const StatusBar = bySurface(terminal, desktop)
