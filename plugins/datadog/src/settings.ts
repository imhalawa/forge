import type { MetricCheck } from './domain/metric-check'

export type Settings = {
  site: string
  apiKey?: string
  applicationKey?: string
  checks: Record<string, MetricCheck>
}
