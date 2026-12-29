import type { Container, View } from '@imhalawa/forge-sdk/contributes'

import type { Added } from './contributions'

export type Spot =
  | { pane: 'left' | 'right'; container: string }
  | { pane: 'bottom'; tab: string }
  | { pane: 'page'; hash: string }

export const spotOf = (view: Added<View>, containers: Added<Container>[]): Spot | undefined => {
  if (view.where === 'bottom') return { pane: 'bottom', tab: view.key }
  if (view.where === 'page') return { pane: 'page', hash: `#/view/${encodeURIComponent(view.key)}` }
  const container = containers.find(one => one.key === view.in)
  return container && { pane: container.where, container: container.key }
}
