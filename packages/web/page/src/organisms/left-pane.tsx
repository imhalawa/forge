import type { RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { Dock } from '../domain/left-pane'
import type { PaneSize } from '../hooks/use-pane'
import { type ContainerProps, ViewContainer } from './view-container'

type Props = {
  pane: PaneSize
  dock?: Dock
  onDock: RefCallback<HTMLElement>
  contained?: ContainerProps
  onClose?: () => void
}

export const LeftPane = ({ pane, dock, onDock, contained, onClose }: Props) => {
  const title = contained?.container.title
  return (
    <>
      {dock && <section className="tree-panel" aria-label={dock.label} ref={onDock} />}
      {!dock && contained && <ViewContainer {...contained} onClose={onClose} />}
      <PaneDivider pane={pane} edge="right" label={dock?.divider ?? `Width of ${title}`} />
    </>
  )
}
