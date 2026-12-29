import type { ReactNode } from 'react'

import type { Active } from './active'
import { createStore } from './keyed-store'
import type { PageHeader, Panes, Question } from './shell'

export const actives = createStore<Active>()
export const heads = createStore<HTMLElement>()
export const slims = createStore<boolean>()

export const host: {
  talk?: (address: string) => void
  reveal?: (viewId: string) => void
  startWork?: () => void
  Widget?: (props: { id: string }) => ReactNode
  Outline?: (props: { address: string }) => ReactNode
} = {}

export const panes = createStore<Panes>()
export const noticesAsked = createStore<number>()

export const shellAdded = createStore<unknown>()

export type Asking = Question & { answer: (given?: 'yes' | 'other') => void }

export const headers = createStore<PageHeader>()
export const titles = createStore<string>()
export const questions = createStore<Asking>()
export const loadedUrls = createStore<string>()
export const unsavedReports = createStore<() => boolean>()

export const hasUnsaved = (plugin?: string): boolean => {
  const reports = plugin ? [unsavedReports.get(plugin)] : unsavedReports.all()
  return reports.some(report => report?.() === true)
}
