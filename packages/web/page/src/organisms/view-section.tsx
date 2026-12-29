import type { View } from '@imhalawa/forge-sdk/contributes'
import { ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import type { Added } from '../domain/contributions'
import { useActions } from '../hooks/use-actions'
import { useRows } from '../hooks/use-rows'
import { Confirm } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { WorkRow } from './work-row'

export type SectionProps = {
  view: Added<View>
  address?: string
  reviewer?: string
  onChat: (address: string) => void
}

type BodyProps = SectionProps

const SectionBody = ({ view, address, reviewer, onChat }: BodyProps) => {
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

export const ViewSection = (props: SectionProps) => {
  const [isOpen, setIsOpen] = useState(true)
  const { view } = props

  return (
    <section className="view-section" aria-label={view.title}>
      <header className="section-head">
        <h3>
          <button type="button" className="section-fold" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {isOpen
              ? <ChevronDownRegular fontSize={16} aria-hidden="true" />
              : <ChevronRightRegular fontSize={16} aria-hidden="true" />}
            <span className="cut">{view.title}</span>
          </button>
        </h3>
      </header>
      {isOpen && <SectionBody {...props} />}
    </section>
  )
}
