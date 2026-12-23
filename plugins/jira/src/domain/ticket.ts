export type Ticket = {
  key: string
  title: string
  status: string
  category: string
  type: string
  isEpic: boolean
  parent?: string
  url?: string
  blockers?: string[]
}

export type Family = {
  keys: string[]
  parents: string[]
}

export type NewTicket = {
  title: string
  project: string
  type: string
  text?: string
  parent?: string
}

export type TicketChange = {
  title?: string
  text?: string
}

export type Transition = {
  id: string
  status: string
  category: string
}
