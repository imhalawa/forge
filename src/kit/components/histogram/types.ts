export type HistogramProps = {
  id: string
  title: string
  counts: readonly number[]
  bucket: number
  unit: string
  limit?: number
  percentile?: { label: string; value: number }
  max?: number
  alt: string
}
