export type CoreEvent = {
  id: number
  name: string
  address?: string
  data: {
    text?: string
    urgent?: boolean
    choices?: { label: string }[]
  }
  at: number
}
