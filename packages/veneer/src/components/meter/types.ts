import type { Tone } from '../../tokens'

export type Segment = { id: string; count: number; tone: Tone }

export type MeterKind = 'count' | 'percent' | 'time' | 'split'

export type MeterProps = { id: string; kind: MeterKind; label?: string; value?: number; max?: number; segments?: Segment[]; labelWidth?: number; role?: 'muted' | 'accent' | 'success' | 'danger' | 'warning' }
