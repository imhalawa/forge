import {
  BotRegular, ChevronDownRegular, ChevronLeftRegular, ChevronRightRegular, CubeRegular, TaskListSquareLtrRegular,
} from '@fluentui/react-icons'
import { type ReactNode, useState } from 'react'

import { IconButton } from '../atoms/press-button'
import { StandingIcon } from '../atoms/standing'
import { titleIn } from '../domain/item-name'
import { isFinished } from '../domain/needs'
import type { Nested } from '../domain/nesting'
import { taskHash } from '../domain/open-pages'
import { addressesIn, type Standing, wholeStanding, type WorkItem } from '../domain/work-item'

type Props = {
  tasks: WorkItem[]
  agentsOf: (addresses: string[]) => Nested[]
  task?: string
  part?: string
  onChat: (address: string) => void
  onHide: () => void
}

type RowProps = {
  level: number
  icon: ReactNode
  name: string
  standing: Standing
  isCurrent?: boolean
  isOpen?: boolean
  onFold?: () => void
  onPick: () => void
}

const LEVEL_PIXELS = 16
const FIRST_PIXELS = 8

const TreeRow = ({ level, icon, name, standing, isCurrent, isOpen, onFold, onPick }: RowProps) => (
  <li className="tree-row" aria-current={isCurrent} style={{ paddingLeft: FIRST_PIXELS + level * LEVEL_PIXELS }}>
    {onFold
      ? <IconButton icon={isOpen ? <ChevronDownRegular fontSize={16} /> : <ChevronRightRegular fontSize={16} />}
          label={`${isOpen ? 'Close' : 'Open'} ${name}`} onPress={onFold} />
      : <span className="no-fold" />}
    <button type="button" className="tree-name" onClick={onPick}>
      {icon}<span className="cut" title={name}>{name}</span>
    </button>
    <StandingIcon standing={standing} />
  </li>
)

export const TaskTree = ({ tasks, agentsOf, task, part, onChat, onHide }: Props) => {
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const isFolded = (item: WorkItem) => folded[item.id] ?? (isFinished(item) && item.address !== task)
  const flip = (item: WorkItem) => setFolded(before => ({ ...before, [item.id]: !isFolded(item) }))
  const go = (item: WorkItem, of: WorkItem) => () => { location.hash = taskHash(of.address, item.id) }

  const partRows = (of: WorkItem) => of.items.flatMap(item => {
    const agents = agentsOf(addressesIn(item)).filter(({ session }) => !session.isGone)
    const isOpen = !isFolded(item)
    const name = titleIn(item.node.label)
    const row = (
      <TreeRow key={item.id} level={1} name={name} standing={wholeStanding(item)}
        icon={<CubeRegular className="muted" fontSize={16} aria-hidden="true" />}
        isCurrent={of.address === task && item.id === part} isOpen={isOpen}
        onFold={agents.length > 0 ? () => flip(item) : undefined} onPick={go(item, of)} />
    )
    const agentRows = isOpen ? agents.map(({ session, level }) => (
      <TreeRow key={`${item.id} ${session.address}`} level={2 + level} name={session.node.label}
        standing={session.standing}
        icon={<BotRegular className="muted" fontSize={16} aria-hidden="true" />}
        onPick={() => {
          go(item, of)()
          onChat(session.address)
        }} />
    )) : []
    return [row, ...agentRows]
  })

  return (
    <section className="tree-panel" aria-label="Tasks">
      <header className="panel-head">
        <h2>Tasks</h2>
        <IconButton icon={<ChevronLeftRegular fontSize={16} />} label="Hide the tasks" onPress={onHide} />
      </header>
      {tasks.length === 0 && <p className="muted panel-words">No tasks yet.</p>}
      <ul>
        {tasks.flatMap(item => [
          <TreeRow key={item.id} level={0} name={titleIn(item.node.label)} standing={wholeStanding(item)}
            icon={<TaskListSquareLtrRegular className="muted" fontSize={16} aria-hidden="true" />}
            isOpen={!isFolded(item)} onFold={item.items.length > 0 ? () => flip(item) : undefined}
            onPick={go(item, item)} />,
          ...(isFolded(item) ? [] : partRows(item)),
        ])}
      </ul>
    </section>
  )
}
