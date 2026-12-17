import type { ColorRole } from '../../tokens'

export type SparklineProps = {
  id: string
  values: (number | null)[]
  threshold?: number
  role?: ColorRole
  alt: string
  width?: number
  height?: number
}
