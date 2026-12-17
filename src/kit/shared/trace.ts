import type { ColorRole } from '../tokens'
import type { TraceEntry, TraceKind } from '../components/trace/types'

export const ROLE: Record<TraceKind, ColorRole> = { event: 'text', checkpoint: 'accent', warning: 'warning', failure: 'danger' }

export const kindOf = (e: TraceEntry): TraceKind => e.kind ?? 'event'

export const mark = (e: TraceEntry) => (kindOf(e) === 'warning' ? '!' : e.n !== undefined ? String(e.n) : '●')
