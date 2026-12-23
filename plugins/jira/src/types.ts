export type Stage = 'todo' | 'doing' | 'done'

export type Source = 'old-store' | 'agent' | 'token'

export type Settings = {
  source: Source
  site: string
  email: string
  token?: string
  server: string
  cloudId: string
  defaultType: string
  stages: Record<string, Stage>
  doneStatuses: string[]
  categories: Record<string, Stage>
}

export type WorkItem = {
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

export type JiraApi = {
  search: (jql: string) => Promise<unknown>
  transitions: (key: string) => Promise<unknown>
  transition: (key: string, transitionId: string) => Promise<unknown>
  create: (ticket: NewTicket) => Promise<unknown>
  update: (key: string, change: TicketChange) => Promise<unknown>
}
