import type { Container, RibbonItem, View } from '@imhalawa/forge-sdk/contributes'

import type { Added, Contributions } from './contributions'

export const TASKS = 'tasks'

export const containerAfter = (current: string, last: string, ribbon: Added<RibbonItem>[]): string => {
  if (current === 'work') return TASKS
  return ribbon.find(item => item.page === current)?.left ?? last
}

export const shownContainer = (kept: string, containers: Added<Container>[]): string =>
  containers.some(one => one.key === kept && one.where === 'left') ? kept : TASKS

export const sectionsIn = (container: string, views: Added<View>[]): Added<View>[] =>
  views.filter(view => view.in === container)

export const pageContainer = (current: string, { containers, views }: Contributions): string | undefined => {
  if (!current.includes(':')) return undefined
  const holds = (container: string) => sectionsIn(container, views).some(view => view.pages?.includes(current))
  return containers.find(one => one.where === 'left' && holds(one.key))?.key
}

export type Dock = { name: string; label: string; divider: string }

export const DOCKS: Record<string, Dock> = {
  review: { name: 'Files', label: 'Changed files', divider: 'Width of the file list' },
  plugins: { name: 'Plugins', label: 'Plugins', divider: 'Width of the plugin list' },
}

export const dockOf = (current: string, isReviewless: boolean): Dock | undefined =>
  current === 'review' && isReviewless ? undefined : DOCKS[current]
