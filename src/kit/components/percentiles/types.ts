import type { ColorRole } from '../../tokens'
export type PercentileSeries = { label: string; values: readonly (number | null)[] }

export type PercentilesProps = {
  id: string
  title: string
  series: readonly PercentileSeries[]
  roles?: readonly (ColorRole | undefined)[]
  limit?: number
  unit?: string
  from?: string
  to?: string
  alt: string
}
