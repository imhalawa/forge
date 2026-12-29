import type { ComponentProps } from 'react'
import { createPortal } from 'react-dom'

import { PaneDivider } from '../atoms/pane-divider'
import { Summary } from '../atoms/summary'
import type { PaneSize } from '../hooks/use-pane'
import { FileList } from './file-list'

type Props = ComponentProps<typeof FileList> & { dock?: HTMLElement | null; pane: PaneSize; isNarrow: boolean }

export const FilesPane = ({ dock, pane, isNarrow, ...list }: Props) => {
  const title = `Changed files (${list.files.length})`
  const files = (
    <nav aria-label="Changed files">
      <FileList {...list} />
    </nav>
  )
  if (dock !== undefined) {
    return dock && createPortal(
      <>
        <header className="panel-head"><h2>{title}</h2></header>
        <div className="review-files">{files}</div>
      </>,
      dock,
    )
  }
  return (
    <>
      <details className="review-files" open={!isNarrow}
        style={{ width: isNarrow ? undefined : `min(${pane.width}px, 28vw)` }}>
        <Summary>{title}</Summary>
        {files}
      </details>
      {!isNarrow && <PaneDivider pane={pane} edge="right" label="Width of the file list" />}
    </>
  )
}
