import type { ColorRole } from '../../tokens'

export type MetricTrend = 'up' | 'down' | 'flat'

export type MetricCount = string | { text: string; href: string; onOpen?: (href: string) => unknown }

export type MetricRow = {
  id: string
  leading?: any
  count: MetricCount
  label: string
  priority?: { icon: string; role: ColorRole; text: string }
  env?: string
  alert?: string
  chart?: any
  since?: string
  trend?: { direction: MetricTrend; alt: string }
  actions?: any
  chevron?: { open: boolean; onToggle: () => unknown }
  detail?: any
}

export type MetricRowsProps = {
  id: string
  rows: readonly MetricRow[]
  columns?: number
}
