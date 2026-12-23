export type MergedChange = {
  state: string
  repository: string
  mergeCommit?: string
  mergedAt?: string
}

export type Merged = {
  commit: string
  at: number
}
