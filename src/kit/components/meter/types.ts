import type { Tone } from '../../tokens'

export type Segment = { id: string; count: number; tone: Tone }

/** `count` reads `5 / 10`, `percent` reads `40%`, `time` reads `1.2s` (`max` is the slowest: no `max`, no bar), `split` reads one toned count per segment. */
export type MeterKind = 'count' | 'percent' | 'time' | 'split'

/** A finished `count` or `percent` (`value` reached `max`) is a filled circle: done is a state, never a bar. */
export type MeterProps = { id: string; kind: MeterKind; label?: string; value?: number; max?: number; segments?: Segment[]; /** Cells the label takes, so the bars and figures of several meters line up. */ labelWidth?: number; role?: 'muted' | 'accent' | 'success' | 'danger' | 'warning' }
