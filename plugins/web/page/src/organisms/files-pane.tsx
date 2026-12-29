import { Summary } from '../atoms/summary'
import { PaneDivider } from '../atoms/pane-divider'
import type { Pane } from '../hooks/use-pane'
import { FileList } from './file-list'
import type { ComponentProps } from 'react'

type Props = ComponentProps<typeof FileList> & { pane: Pane; isNarrow: boolean }

export const FilesPane = ({ pane, isNarrow, ...list }: Props) => (
  <>
    <details className="review-files" open={!isNarrow}
      style={{ width: isNarrow ? undefined : `min(${pane.width}px, 28vw)` }}>
      <Summary>Changed files ({list.files.length})</Summary>
      <nav aria-label="Changed files">
        <FileList {...list} />
      </nav>
    </details>
    {!isNarrow && <PaneDivider pane={pane} edge="right" label="Width of the file list" />}
  </>
)
