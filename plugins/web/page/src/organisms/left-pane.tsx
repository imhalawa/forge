import type { ComponentProps, RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { PaneSize } from '../hooks/use-pane'
import { TaskTree } from './task-tree'

type Props = ComponentProps<typeof TaskTree> & {
  pane: PaneSize
  isFiles: boolean
  onFiles: RefCallback<HTMLElement>
}

export const LeftPane = ({ pane, isFiles, onFiles, ...tree }: Props) => (
  <>
    {isFiles ? <section className="tree-panel" aria-label="Changed files" ref={onFiles} /> : <TaskTree {...tree} />}
    <PaneDivider pane={pane} edge="right" label={isFiles ? 'Width of the file list' : 'Width of the tasks'} />
  </>
)
