import type { TokenName } from '@imhalawa/forge-sdk/theme-tokens'
import type { ReactElement, ReactNode } from 'react'

import type { Active } from './active'
import type { ShownNeed } from './added-needs'
import type { CoreEvent } from './core-event'
import type { Failure } from './failure'

export type Layout = 'page' | 'full' | 'zen'

export type HeaderItem = { id: string; label: string; icon: ReactElement; keys?: string }

export type HeaderAction = HeaderItem & {
  text?: string
  isMain?: boolean
  isDisabled?: boolean
  href?: string
  note?: string
  press?: () => void
  items?: (HeaderItem & { press: () => void })[]
}

export type PageHeader = {
  name: string
  isNamed?: boolean
  about?: string
  tooltip?: string
  progress?: { value: number; max: number; text: string; label?: string }
  marks?: { icon: ReactElement; text: string }[]
  actions: HeaderAction[][]
}

export type Question = { title: string; text: string; yes: string; other?: string }

export type Asked<Value> = { value?: Value; problem?: Failure; reload: () => Promise<void> }

export type ShownWidget = { id: string; title: string; icon: string; size: 1 | 2 }

export type Panes = { left: boolean; right: boolean; bottom: boolean }

export type Shell = {
  useAsk: <Value>(name: string | undefined, address?: string, input?: unknown) => Asked<Value>
  act: <Value>(name: string, address?: string, input?: unknown) => Promise<Value>
  useKept: <Value>(key: string, first: Value) => readonly [Value, (next: Value) => void]
  useContext: <Value>(name: string) => readonly [Value | undefined, (next: Value) => void]
  useLayout: () => Layout
  layout: (mode: Layout) => void
  useHeader: (header: PageHeader) => void
  title: (text: string) => void
  confirm: (question: Question) => Promise<'yes' | 'other' | undefined>
  unsaved: (report: () => boolean) => void
  useWidgets: () => ShownWidget[]
  Widget: (props: { id: string }) => ReactNode
  Outline: (props: { address: string }) => ReactNode
  useNeedsYou: () => { rows: ShownNeed[]; isRead: boolean; problem?: Failure }
  useEvents: (names: string[]) => CoreEvent[]
  usePanes: () => Panes
  useActive: () => Active
  reveal: (viewId: string) => void
  Head: (props: { children: ReactNode }) => ReactNode
  useSlim: (isSlim: boolean) => void
  startWork: () => void
  useTheme: () => { mode: 'light' | 'dark'; colors: Record<TokenName, string> }
}

export type ViewProps = { shell: Shell; address?: string; item?: string }
