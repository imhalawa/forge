import { desktopStrip } from '../../shared/plot'
import { statusStrip } from '../../shared/strips'
import type { Surface } from '../../surface'
import type { StatusTimelineProps } from './types'

export const desktop = (k: Surface, p: StatusTimelineProps) => desktopStrip(k, statusStrip(k, p).strip)
