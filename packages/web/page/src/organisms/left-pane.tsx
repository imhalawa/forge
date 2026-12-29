import type { ComponentProps, RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { Dock } from '../domain/left-pane'
import type { PaneSize } from '../hooks/use-pane'
import { TaskTree } from './task-tree'
import { type ContainerProps, ViewContainer } from './view-container'

type Props = ComponentProps<typeof TaskTree> & {
  pane: PaneSize
  dock?: Dock
  onDock: RefCallback<HTMLElement>
  contained?: ContainerProps
  onClose?: () => void
}

export const LeftPane = ({ pane, dock, onDock, contained, onClose, ...tree }: Props) => {
  const title = contained?.container.title
  const shown = contained
    ? <ViewContainer {...contained} onClose={onClose} />
    : <TaskTree {...tree} onClose={onClose} />
  return (
    <>
      {dock ? <section className="tree-panel" aria-label={dock.label} ref={onDock} /> : shown}
      <PaneDivider pane={pane} edge="right"
        label={dock?.divider ?? (title ? `Width of ${title}` : 'Width of the tasks')} />
    </>
  )
}
