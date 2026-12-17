import type { ColorRole } from '../../tokens'

export type SparklineProps = {
  id: string
  /** One number per step; `null` is a gap. */
  values: (number | null)[]
  /** A limit, drawn as a dashed line on desktop. On the terminal it only sets the scale, so a value over it is the full block. */
  threshold?: number
  role?: ColorRole
  /** What the line says: "p95 latency, last 24 hours". */
  alt: string
  /** Desktop width in px. Default 80. */
  width?: number
  /** Desktop height in px. Default 24; 16 fits one 24px row. */
  height?: number
}
