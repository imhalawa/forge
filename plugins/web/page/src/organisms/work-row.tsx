import { Button, Link } from '@fluentui/react-components'
import { ChevronDownRegular, ChevronRightRegular, EyeRegular, HistoryRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { CountList } from '../atoms/count-list'
import { iconOf, NodeIcon } from '../atoms/node-icon'
import { Tool } from '../atoms/tool'
import { Words } from '../atoms/words'
import { REVIEW_QUERY, reviewActionOf } from '../domain/plugin-needs'
import { PersonChip } from '../atoms/person-chip'
import { startsOpen } from '../domain/open-nodes'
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
  const isOpen = chosen ?? (actions.isFiltering || startsOpen(node, children))
  const rows = node.rows ?? []
  const isFoldable = rows.length + children.length > 0
  const review = isExtra ? undefined : reviewActionOf(node, address, actions.reviewer)
  const buttons = [...(review ? [review] : []), ...(node.actions ?? [])]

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
            {node.url
              ? <Link href={node.url} target="_blank" rel="noreferrer">{node.label}</Link>
              : <span><Words text={node.label} /></span>}
            {node.state && <span className={`state ${node.tone ?? 'neutral'}`}>{node.state}</span>}
            {isOld && <span className="old"><HistoryRegular fontSize={16} aria-hidden="true" />Old, last known</span>}
            {isReference && <span className="muted">Shown above</span>}
            <CountList counts={node.counts} />
          </span>
          {node.note && <span className="muted"><Words text={node.note} /></span>}
          {node.people && (
            <span className="people">{node.people.map(person => <PersonChip key={person.name} {...person} />)}</span>
          )}
          {buttons.length > 0 && (
            <span className="node-tools">
              {buttons.map((action, index) => {
                const Icon = action.request === REVIEW_QUERY ? EyeRegular : iconOf(action.icon)
                return (
                  <Button
                    key={index}
                    size="small"
                    icon={Icon ? <Icon /> : undefined}
                    disabledFocusable={actions.isBusy}
                    onClick={() => actions.press(action, action.address ?? address)}
                  >
                    {action.label}
                  </Button>
                )
              })}
            </span>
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
