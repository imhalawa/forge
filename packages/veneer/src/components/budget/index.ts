import { bySurface } from '../../split'
import { desktop } from './desktop'
import { terminal } from './terminal'

export type { BudgetProps } from './types'

export const Budget = bySurface(terminal, desktop)
