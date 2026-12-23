import type { ColorRole } from '../../tokens'

export type SparklineProps = {
  id: string
  values: (number | null)[]
  threshold?: number
  role?: ColorRole
  zones?: { from: number; role: ColorRole }[]
  direction?: 'above' | 'below'
  domain?: [number, number]
  alt: string
  width?: number
  height?: number
}
