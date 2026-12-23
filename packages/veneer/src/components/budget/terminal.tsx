import { terminalStrip } from '../../shared/plot'
import { budgetStrip } from '../../shared/strips'
import type { Surface } from '../../surface'
import type { BudgetProps } from './types'

export const terminal = (k: Surface, p: BudgetProps) => {
  const s = budgetStrip(k, p)
  return terminalStrip(k, s.strip, s.cells, s.axis)
}
