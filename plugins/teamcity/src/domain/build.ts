export type Build = {
  number: string
  state: string
  status?: string
  revisions: string[]
  url?: string
  queuedAt?: number
  startedAt?: number
  finishedAt?: number
}
