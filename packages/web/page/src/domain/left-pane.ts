import type { Container, RibbonItem, View } from '@imhalawa/forge-sdk/contributes'

import type { Added } from './contributions'

export const TASKS = 'tasks'

export const containerAfter = (current: string, last: string, ribbon: Added<RibbonItem>[]): string => {
  if (current === 'work') return TASKS
  return ribbon.find(item => item.page === current)?.left ?? last
}

export const shownContainer = (kept: string, containers: Added<Container>[]): string =>
  containers.some(one => one.key === kept && one.where === 'left') ? kept : TASKS

export const sectionsIn = (container: string, views: Added<View>[]): Added<View>[] =>
  views.filter(view => view.in === container)

export type Dock = { name: string; label: string; divider: string }

export const DOCKS: Record<string, Dock> = {
  review: { name: 'Files', label: 'Changed files', divider: 'Width of the file list' },
  plugins: { name: 'Plugins', label: 'Plugins', divider: 'Width of the plugin list' },
}

export const dockOf = (current: string, reviewer: string | undefined): Dock | undefined =>
  current === 'review' && !reviewer ? undefined : DOCKS[current]
