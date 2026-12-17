import type { ColorRole } from '../tokens'
import type { MarkState } from '../components/mark/types'

export const STATES: Record<MarkState, { role: ColorRole; dash?: string; cross?: boolean; tick: string }> = {
  running: { role: 'text', tick: '' },
  optional: { role: 'text', dash: '3 2', tick: '┄' },
  degraded: { role: 'warning', tick: '!' },
  failing: { role: 'danger', cross: true, tick: '✕' },
  unknown: { role: 'muted', dash: '1 2', tick: '?' },
}

export const FOOTPRINT = { cols: 5, rows: 2 }

export const columns = (label: string | undefined, width: number | undefined) => width ?? Math.max(FOOTPRINT.cols, label?.length ?? 0)

export const placed = (at: { col: number; row: number } | undefined) => (at ? { position: 'absolute' as const, left: at.col, top: at.row } : {})
