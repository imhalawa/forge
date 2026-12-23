import type { MetricCheck } from './domain/metric-check'

export type Settings = {
  site: string
  source: 'token' | 'agent'
  server: string
  apiKey?: string
  applicationKey?: string
  checks: Record<string, MetricCheck>
}
