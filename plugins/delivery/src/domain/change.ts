export type ChangeFacts = {
  state: string
  mergeable?: boolean
  missing?: string[]
  checks?: { state: string }[]
}
