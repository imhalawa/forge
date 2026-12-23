import { terminalStrip } from '../../shared/plot'
import { statusStrip } from '../../shared/strips'
import type { Surface } from '../../surface'
import type { StatusTimelineProps } from './types'

export const terminal = (k: Surface, p: StatusTimelineProps) => {
  const s = statusStrip(k, p)
  return terminalStrip(k, s.strip, s.cells, s.axis)
}
