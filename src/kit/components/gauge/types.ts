import type { ColorRole } from '../../tokens'
export type GaugeProps = {
  id: string
  value: number
  limit: number
  max?: number
  unit?: string
  role?: ColorRole
  cols?: number
  shape?: 'dial' | 'bar'
  alt: string
}
