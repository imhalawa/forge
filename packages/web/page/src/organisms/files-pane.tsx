import { Accordion, AccordionHeader, AccordionItem, AccordionPanel } from '@fluentui/react-components'
import type { ComponentProps } from 'react'
import { createPortal } from 'react-dom'

import { PaneDivider } from '../atoms/pane-divider'
import { useKept } from '../hooks/use-kept'
import type { PaneSize } from '../hooks/use-pane'
import { FileList } from './file-list'

type ListProps = Omit<ComponentProps<typeof FileList>, 'isFlat' | 'onFlat'>
type Props = ListProps & { dock?: HTMLElement | null; pane: PaneSize; isNarrow: boolean }

export const FilesPane = ({ dock, pane, isNarrow, ...list }: Props) => {
  const [isFlat, setIsFlat] = useKept('files-flat', false)
  const title = `Changed files (${list.files.length})`
  const files = (
    <nav aria-label="Changed files">
      <FileList {...list} isFlat={isFlat} onFlat={setIsFlat} />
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
  const style = { width: isNarrow ? undefined : `min(${pane.width}px, 28vw)` }
  const folded = (
    <Accordion collapsible className="review-files" style={style}>
      <AccordionItem value="files">
        <AccordionHeader size="small">{title}</AccordionHeader>
        <AccordionPanel collapseMotion={null}>{files}</AccordionPanel>
      </AccordionItem>
    </Accordion>
  )
  return (
    <>
      {isNarrow ? folded : <div className="review-files" style={style}>{files}</div>}
      {!isNarrow && <PaneDivider pane={pane} edge="right" label="Width of the file list" />}
    </>
  )
}
