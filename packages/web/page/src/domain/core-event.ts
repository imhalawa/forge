export type Show = 'activity' | 'toast' | 'news'

export type CoreEvent = {
  id: number
  name: string
  address?: string
  data: {
    text?: string
    show?: Show[]
    kind?: 'question'
    urgent?: boolean
    choices?: { label: string }[]
  }
  at: number
}
