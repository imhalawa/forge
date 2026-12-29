import type { Theme } from './theme-checks'

export type { Theme } from './theme-checks'
export type Run = { command: string } | { address: string }
export type Titled = Run & { title: string }
export type Iconed = Run & { title: string; icon: string }

export type RibbonItem = {
  id: string
  title: string
  icon: string
  left?: string
  page?: string
  badge?: string
  order?: number
}

export type Container = { id: string; title: string; icon: string; where: 'left' | 'right'; order?: number }

export type View = {
  id: string
  title: string
  icon: string
  rows?: string
  module?: string
  style?: string
  in?: string
  where?: 'bottom' | 'page'
  pages?: string[]
  actions?: Iconed[]
  menu?: Titled[]
  order?: number
  route?: string
  opens?: string[]
  accepts?: string
  hides?: 'bottom'[]
  tabbed?: boolean
}

export type Widget = {
  id: string
  title: string
  icon: string
  size: 1 | 2
  rows?: string
  module?: string
  style?: string
  order?: number
}

export type Empty = {
  view: string
  text?: string
  actions?: (Titled & { as: 'link' | 'button' })[]
}
export type QuickAction = Iconed & { container: string }
export type Status = { id: string; query: string; view?: string; icon?: string }
export type NewWorkEntry = { command: string; title: string; hint: string; yes: string }

export type Search = { query: string; title: string; icon: string }

export type Sessions = { facts: string; agents?: string }

export type Contributes = {
  themes?: Theme[]
  ribbon?: RibbonItem[]
  containers?: Container[]
  views?: View[]
  widgets?: Widget[]
  empty?: Empty[]
  quickActions?: QuickAction[]
  topActions?: Iconed[]
  status?: Status[]
  newWork?: NewWorkEntry[]
  needsYou?: string
  search?: Search
  sessions?: Sessions
  announce?: string[]
  refreshOn?: string[]
}
