export type Check = {
  name: string
  query: string
  limit: number
  compare: 'below' | 'above'
  minutes?: number
}

export type Settings = {
  site: string
  source: 'token' | 'agent'
  server: string
  apiKey?: string
  applicationKey?: string
  checks: Record<string, Check>
}

export type Outcome = {
  outcome: 'holds' | 'fails' | 'no-data'
  value?: number
  limit: number
  url?: string
}

export type Window = {
  from: number
  to: number
}
