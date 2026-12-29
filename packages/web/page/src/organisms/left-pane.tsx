import type { ComponentProps, RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { PaneSize } from '../hooks/use-pane'
import { TaskTree } from './task-tree'

export type Dock = { name: string; label: string; divider: string }

export const DOCKS: Record<string, Dock> = {
  review: { name: 'Files', label: 'Changed files', divider: 'Width of the file list' },
  plugins: { name: 'Plugins', label: 'Plugins', divider: 'Width of the plugin list' },
}

type Props = ComponentProps<typeof TaskTree> & {
  pane: PaneSize
  dock?: Dock
  onDock: RefCallback<HTMLElement>
}

export const LeftPane = ({ pane, dock, onDock, ...tree }: Props) => (
  <>
    {dock ? <section className="tree-panel" aria-label={dock.label} ref={onDock} /> : <TaskTree {...tree} />}
    <PaneDivider pane={pane} edge="right" label={dock?.divider ?? 'Width of the tasks'} />
  </>
)
