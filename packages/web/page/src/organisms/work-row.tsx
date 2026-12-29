import { ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { Tree, TreeItem, TreeItemLayout, type TreeItemProps } from '@fluentui/react-components'
import { useState, type KeyboardEvent } from 'react'

import { CountList } from '../atoms/count-list'
import { NodeIcon } from '../atoms/node-icon'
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
  value: string
  node: RowNode
  address: string
  isOld?: boolean
  isReference?: boolean
  isExtra?: boolean
  children?: DrawnNode[]
  actions: RowActions
}

export const WorkRow = (props: Props) => {
  const { value, node, address, isOld, isReference, isExtra, children = [], actions } = props
  const [chosen, setChosen] = useState<boolean>()
  const views = usePageViews()
  const isOpen = chosen ?? (actions.isFiltering || startsOpen(node, children))
  const rows = node.rows ?? []
  const isFoldable = rows.length + children.length > 0
  const review = isExtra ? undefined : reviewActionOf(node, address, actions.reviewer)
  const own = [...(review ? [review] : []), ...(node.actions ?? [])]
  const buttons = isExtra ? own : rowActions(own, address, views)

  const flip: TreeItemProps['onOpenChange'] = (event, data) => {
    event.stopPropagation()
    if (data.type !== 'Click' && data.type !== 'Enter') setChosen(data.open)
  }
  const enter = (event: KeyboardEvent) => {
    if (isFoldable && event.key === 'Enter' && event.target === event.currentTarget) setChosen(!isOpen)
  }
  const hint = isOpen ? `Hide what is under ${node.label}` : `Show what is under ${node.label}`

  return (
    <TreeItem itemType={isFoldable ? 'branch' : 'leaf'} value={value} open={isOpen} onOpenChange={flip}
      onKeyDown={enter}>
      <TreeItemLayout className="node"
        expandIcon={isFoldable
          ? <span title={hint}>{isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}</span>
          : undefined}
        iconBefore={<NodeIcon name={node.icon} tone={node.tone} label={node.state ?? node.icon ?? 'Item'} />}>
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
      </TreeItemLayout>
      {isFoldable && (
        <Tree>
          {rows.map((row, index) => (
            <WorkRow key={`row-${index}`} value={`${value}/row-${index}`} node={row} address={address}
              actions={actions} isExtra />
          ))}
          {children.map(child => (
            <WorkRow key={child.address} value={`${value}/${child.address}`} {...child} actions={actions} />
          ))}
        </Tree>
      )}
    </TreeItem>
  )
}
