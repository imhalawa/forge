import { Avatar, Button, Link } from '@fluentui/react-components'
import { ChevronDownRegular, ChevronRightRegular, EyeRegular, HistoryRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { iconOf, NodeIcon } from '../atoms/node-icon'
import { Tool } from '../atoms/tool'
import { Words } from '../atoms/words'
import { isReviewable, REVIEW_CONTRACT, type ReviewSources } from '../library/plugin-needs'
import { startsOpen } from '../library/starts-open'
import type { DrawnNode, NodeAction, Person, RowNode } from '../library/types'

export type RowActions = {
  press: (action: NodeAction, address: string) => void
  reviewSources?: ReviewSources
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

const PersonChip = ({ name, url, state }: Person) => (
  <span className="person">
    <Avatar size={24} name={name} aria-hidden="true" />
    {url ? <Link href={url} target="_blank" rel="noreferrer">{name}</Link> : <span>{name}</span>}
    {state && <span className="muted">{state}</span>}
  </span>
)

const reviewActionOf = (node: RowNode, address: string, sources?: ReviewSources): NodeAction | undefined => {
  const hasOwn = node.actions?.some(action => action.contract === REVIEW_CONTRACT)
  if (hasOwn || !isReviewable(address, sources)) return undefined
  return { label: 'Review', contract: REVIEW_CONTRACT }
}

export const WorkRow = (props: Props) => {
  const { node, address, isOld, isReference, isExtra, children = [], actions } = props
  const [chosen, setChosen] = useState<boolean>()
  const isOpen = chosen ?? (actions.isFiltering || startsOpen(node, children))
  const rows = node.rows ?? []
  const isFoldable = rows.length + children.length > 0
  const review = isExtra ? undefined : reviewActionOf(node, address, actions.reviewSources)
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
            {node.counts?.map((count, index) => {
              const Icon = iconOf(count.icon)
              return (
                <span key={index} className="count" title={count.label}>
                  {Icon && <Icon fontSize={16} aria-label={count.label} />}
                  {count.text}
                  {!Icon && count.label && ` ${count.label}`}
                </span>
              )
            })}
          </span>
          {node.note && <span className="muted"><Words text={node.note} /></span>}
          {node.people && (
            <span className="people">{node.people.map(person => <PersonChip key={person.name} {...person} />)}</span>
          )}
          {buttons.length > 0 && (
            <span className="node-tools">
              {buttons.map((action, index) => {
                const Icon = action.contract === REVIEW_CONTRACT ? EyeRegular : iconOf(action.icon)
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
