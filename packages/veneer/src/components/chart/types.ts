import type { ColorRole } from '../../tokens'
export type ChartProps = {
  id: string
  title: string
  values: readonly (number | null)[]
  roles?: readonly (ColorRole | undefined)[]
  limit?: number
  max?: number
  buckets?: number
  marker?: { at: number; label: string }
  from?: string
  to?: string
  readout?: string
  alt: string
}
