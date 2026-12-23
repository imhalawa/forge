import type { ShapeName } from '../../marks/shapes'

export type MarkState = 'running' | 'optional' | 'degraded' | 'failing' | 'unknown'

export type MarkProps = {
  id: string
  shape: ShapeName
  label?: string
  state?: MarkState
  alt?: string
  width?: number
  compact?: boolean
  at?: { col: number; row: number }
}
