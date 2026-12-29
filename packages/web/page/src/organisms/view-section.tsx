import type { View } from '@imhalawa/forge-sdk/contributes'
import { ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import type { DragEvent, KeyboardEvent, RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { Added } from '../domain/contributions'
import { useActions } from '../hooks/use-actions'
import type { PaneSize } from '../hooks/use-pane'
import { useRows } from '../hooks/use-rows'
import type { Sections } from '../hooks/use-section-state'
import { Confirm } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { SectionMenu } from '../molecules/section-menu'
import { WorkRow } from './work-row'

export type RowsProps = {
  view: Added<View>
  address?: string
  reviewer?: string
  onChat: (address: string) => void
}

const SectionBody = ({ view, address, reviewer, onChat }: RowsProps) => {
  const { roots, problem, reload } = useRows(view, address)
  const { press, isBusy, failure, question, close } = useActions(reload, onChat)
  const rowActions = { press, isBusy, isFiltering: false, reviewer }

  return (
    <div className="section-body">
      <ProblemNotice problem={problem} />
      <ProblemNotice problem={failure} />
      {!roots && !problem && <p className="muted panel-words">Reading</p>}
      {roots && roots.length > 0 && (
        <ul className="run-tree">{roots.map(root => <WorkRow key={root.address} {...root} actions={rowActions} />)}</ul>
      )}
      {roots?.length === 0 && <p className="muted panel-words">Nothing here yet</p>}
      <Confirm question={question} onClose={close} />
    </div>
  )
}

const DRAGGED = 'text/forge-section'

type Props = RowsProps & {
  sections: Sections
  height?: number
  edge?: PaneSize
  keep: RefCallback<HTMLElement>
}

export const ViewSection = ({ sections, height, edge, keep, ...rows }: Props) => {
  const { key, title } = rows.view
  const isOpen = sections.isOpen(key)
  const at = sections.shown.indexOf(key)
  const move = (event: KeyboardEvent) => {
    const by = event.altKey ? { ArrowUp: -1, ArrowDown: 1 }[event.key] : undefined
    if (by === undefined) return
    event.preventDefault()
    sections.step(key, by)
  }
  const drop = (event: DragEvent) => {
    const dragged = event.dataTransfer.getData(DRAGGED)
    if (dragged) sections.drop(dragged, key)
  }
  const entries = [
    { label: 'Move up', isDisabled: at === 0, run: () => sections.step(key, -1) },
    { label: 'Move down', isDisabled: at === sections.shown.length - 1, run: () => sections.step(key, 1) },
    { label: 'Hide', run: () => sections.toggleHidden(key) },
  ]

  return (
    <section className="view-section" aria-label={title} ref={keep} style={isOpen ? { height } : undefined}>
      {isOpen && edge && <PaneDivider pane={edge} edge="top" label={`Height of ${title}`} />}
      <header className="section-head" draggable onKeyDown={move}
        onDragStart={event => event.dataTransfer.setData(DRAGGED, key)}
        onDragOver={event => event.preventDefault()} onDrop={drop}>
        <h3>
          <button type="button" className="section-fold" aria-expanded={isOpen} onClick={() => sections.fold(key)}>
            {isOpen
              ? <ChevronDownRegular fontSize={16} aria-hidden="true" />
              : <ChevronRightRegular fontSize={16} aria-hidden="true" />}
            <span className="cut">{title}</span>
          </button>
        </h3>
        <SectionMenu title={title} entries={entries} />
      </header>
      {isOpen && <SectionBody {...rows} />}
    </section>
  )
}
