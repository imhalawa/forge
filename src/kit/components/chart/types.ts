export type ChartProps = {
  id: string
  title: string
  values: readonly (number | null)[]
  limit?: number
  max?: number
  buckets?: number
  marker?: { at: number; label: string }
  from?: string
  to?: string
  readout?: string
  alt: string
}
