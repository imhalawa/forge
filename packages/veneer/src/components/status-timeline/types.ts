export type StatusState = 'up' | 'degraded' | 'down'

export type StatusTimelineProps = {
  id: string
  title: string
  states: readonly StatusState[]
  from?: string
  to?: string
  alt: string
}
