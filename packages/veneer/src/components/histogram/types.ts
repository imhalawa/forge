import type { ColorRole } from '../../tokens'
export type HistogramProps = {
  id: string
  title: string
  counts: readonly number[]
  roles?: readonly (ColorRole | undefined)[]
  bucket: number
  unit: string
  limit?: number
  percentile?: { label: string; value: number }
  max?: number
  alt: string
}
