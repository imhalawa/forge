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
  trend?: { direction: MetricTrend; alt: string; delta?: string; role?: ColorRole }
  actions?: any
  chevron?: { open: boolean; onToggle: () => unknown }
  detail?: any
}

export type MetricGrid = { count: number; label: number; priority: number; env: number; alert: number; since: number; chart: number; trend: boolean; delta: number }

export type MetricRowsProps = {
  id: string
  rows: readonly MetricRow[]
  align?: readonly MetricRow[]
}
