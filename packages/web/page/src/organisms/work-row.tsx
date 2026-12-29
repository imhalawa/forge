import { ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { CountList } from '../atoms/count-list'
import { NodeIcon } from '../atoms/node-icon'
import { Tool } from '../atoms/tool'
import { Words } from '../atoms/words'
import { rowActions } from '../domain/module-views'
import { reviewActionOf } from '../domain/plugin-needs'
import { ActionButtons } from '../molecules/action-buttons'
import { LastKnown, People, RowLabel } from '../molecules/row-parts'
import { startsOpen } from '../domain/open-nodes'
import { usePageViews } from '../hooks/use-page-views'
import type { DrawnNode, NodeAction, RowNode } from '../domain/tree-node'

export type RowActions = {
  press: (action: NodeAction, address: string) => void
  reviewer?: string
  isBusy: boolean
  isFiltering: boolean
}

type Props = {
  node: RowNode
  address: string
  isOld?: boolean
  isReference?: boolean
  isExtra?: boolean
  children?: DrawnNode[]
  actions: RowActions
}

export const WorkRow = (props: Props) => {
  const { node, address, isOld, isReference, isExtra, children = [], actions } = props
  const [chosen, setChosen] = useState<boolean>()
  const views = usePageViews()
  const isOpen = chosen ?? (actions.isFiltering || startsOpen(node, children))
  const rows = node.rows ?? []
  const isFoldable = rows.length + children.length > 0
  const review = isExtra ? undefined : reviewActionOf(node, address, actions.reviewer)
  const own = [...(review ? [review] : []), ...(node.actions ?? [])]
  const buttons = isExtra ? own : rowActions(own, address, views)

  return (
    <li>
      <div className="node">
        {isFoldable
          ? (
            <Tool
              icon={isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}
              label={isOpen ? `Hide what is under ${node.label}` : `Show what is under ${node.label}`}
              onPress={() => setChosen(!isOpen)}
            />
          )
          : <span className="no-fold" />}
        <NodeIcon name={node.icon} tone={node.tone} label={node.state ?? node.icon ?? 'Item'} />
        <div className="node-text">
          <span className="node-title">
            <RowLabel text={node.label} url={node.url} />
            {node.state && <span className={`state ${node.tone ?? 'neutral'}`}>{node.state}</span>}
            {isOld && <LastKnown />}
            {isReference && <span className="muted">Shown above</span>}
            <CountList counts={node.counts} />
          </span>
          {node.note && <span className="muted"><Words text={node.note} /></span>}
          <People people={node.people} />
          {buttons.length > 0 && (
            <ActionButtons actions={buttons} address={address} isBusy={actions.isBusy} press={actions.press} />
          )}
        </div>
      </div>
      {isOpen && isFoldable && (
        <ul>
          {rows.map((row, index) => (
            <WorkRow key={`row-${index}`} node={row} address={address} actions={actions} isExtra />
          ))}
          {children.map(child => <WorkRow key={child.address} {...child} actions={actions} />)}
        </ul>
      )}
    </li>
  )
}
