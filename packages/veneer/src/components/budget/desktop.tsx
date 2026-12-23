import { desktopStrip } from '../../shared/plot'
import { budgetStrip } from '../../shared/strips'
import type { Surface } from '../../surface'
import type { BudgetProps } from './types'

export const desktop = (k: Surface, p: BudgetProps) => desktopStrip(k, budgetStrip(k, p).strip)
