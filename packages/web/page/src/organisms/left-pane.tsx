import type { ComponentProps, RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { PaneSize } from '../hooks/use-pane'
import { TaskTree } from './task-tree'
import { type ContainerProps, ViewContainer } from './view-container'

export type Dock = { name: string; label: string; divider: string }

export const DOCKS: Record<string, Dock> = {
  review: { name: 'Files', label: 'Changed files', divider: 'Width of the file list' },
  plugins: { name: 'Plugins', label: 'Plugins', divider: 'Width of the plugin list' },
}

type Props = ComponentProps<typeof TaskTree> & {
  pane: PaneSize
  dock?: Dock
  onDock: RefCallback<HTMLElement>
  contained?: ContainerProps
}

export const LeftPane = ({ pane, dock, onDock, contained, ...tree }: Props) => {
  const title = contained?.container.title
  const shown = contained ? <ViewContainer {...contained} /> : <TaskTree {...tree} />
  return (
    <>
      {dock ? <section className="tree-panel" aria-label={dock.label} ref={onDock} /> : shown}
      <PaneDivider pane={pane} edge="right"
        label={dock?.divider ?? (title ? `Width of ${title}` : 'Width of the tasks')} />
    </>
  )
}
