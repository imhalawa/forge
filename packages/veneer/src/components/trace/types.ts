export type TraceKind = 'event' | 'checkpoint' | 'warning' | 'failure'

export type TraceEntry = {
  id: string
  time: string
  text: string
  kind?: TraceKind
  n?: number
  source?: string
  delta?: string
  href?: string
  onOpen?: (href: string) => unknown
}

export type TraceProps = {
  id: string
  entries: TraceEntry[]
  timeWidth?: number
  sourceWidth?: number
  alt: string
}
