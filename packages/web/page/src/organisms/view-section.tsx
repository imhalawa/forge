import {
  Accordion, AccordionHeader, AccordionItem, AccordionPanel, Tree,
} from '@fluentui/react-components'
import type { View } from '@imhalawa/forge-sdk/contributes'
import { type DragEvent, type KeyboardEvent, type RefCallback } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import type { Added, Contributions } from '../domain/contributions'
import { appliesTo, emptyFor } from '../domain/empty-content'
import { titleKey } from '../domain/module-views'
import { useActions } from '../hooks/use-actions'
import type { PaneSize } from '../hooks/use-pane'
import { useRows } from '../hooks/use-rows'
import { useRun } from '../hooks/use-run'
import type { Sections } from '../hooks/use-section-state'
import { useToldTitle } from '../hooks/use-told-title'
import { Confirm } from '../molecules/confirm'
import { EmptyContent } from '../molecules/empty-content'
import { ProblemNotice } from '../molecules/problem-notice'
import { RunButtons } from '../molecules/run-buttons'
import { SectionMenu } from '../molecules/section-menu'
import { ModuleView } from './module-view'
import { WorkRow } from './work-row'

export type RowsProps = {
  view: Added<View>
  current: string
  empty: Contributions['empty']
  address?: string
  reviewer?: string
  onChat: (address: string) => void
}

export const SectionBody = (props: RowsProps) => (
  props.view.module
    ? <ModuleView view={props.view} address={props.address} />
    : <RowsBody {...props} />
)

const RowsBody = ({ view, current, empty, address, reviewer, onChat }: RowsProps) => {
  const isApplying = appliesTo(view, current)
  const { roots, problem, reload } = useRows(view, address, isApplying)
  const { onRun, problem: runProblem } = useRun(onChat, address, reload)
  const isEmpty = !isApplying || roots?.length === 0
  const { press, isBusy, failure, question, close } = useActions(reload, onChat)
  const rowActions = { press, isBusy, isFiltering: false, reviewer }

  return (
    <div className="section-body">
      <ProblemNotice problem={problem} />
      <ProblemNotice problem={failure ?? runProblem} />
      {!isEmpty && !roots && !problem && <p className="muted panel-words">Reading</p>}
      {!isEmpty && roots && (
        <Tree className="run-tree" aria-label="Items">
          {roots.map(root => <WorkRow key={root.address} value={root.address} {...root} actions={rowActions} />)}
        </Tree>
      )}
      {isEmpty && <EmptyContent entries={emptyFor(view.key, empty)} onRun={onRun} />}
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
  const { key, actions, menu } = rows.view
  const title = useToldTitle(titleKey(key, rows.address), rows.view.title)
  const headRun = useRun(rows.onChat, rows.address)
  const added = actions?.map((action, index) => ({ ...rows.view, ...action, key: `${key}:${index}` })) ?? []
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
    ...(menu ?? []).map(entry => ({ label: entry.title, run: () => headRun.onRun(entry) })),
  ]

  return (
    <section className="view-section" aria-label={title} ref={keep} style={isOpen ? { height } : undefined}>
      {isOpen && edge && <PaneDivider pane={edge} edge="top" label={`Height of ${title}`} />}
      <Accordion collapsible openItems={isOpen ? [key] : []} onToggle={() => sections.fold(key)}>
        <AccordionItem value={key}>
          <header className="section-head" draggable onKeyDown={move}
            onDragStart={event => event.dataTransfer.setData(DRAGGED, key)}
            onDragOver={event => event.preventDefault()} onDrop={drop}>
            <AccordionHeader as="h3" size="small" className="section-fold">
              <span className="cut">{title}</span>
            </AccordionHeader>
            <RunButtons actions={added} onRun={headRun.onRun} isIconOnly />
            <SectionMenu title={title} entries={entries} />
          </header>
          <ProblemNotice problem={headRun.problem} />
          <AccordionPanel>{isOpen && <SectionBody {...rows} />}</AccordionPanel>
        </AccordionItem>
      </Accordion>
    </section>
  )
}
