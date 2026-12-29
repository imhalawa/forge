import {
  Dialog, DialogSurface, Input, MenuGroup, MenuGroupHeader, MenuItem, MenuList, Tab, TabList,
  useArrowNavigationGroup,
} from '@fluentui/react-components'
import {
  BotRegular, DismissRegular, type FluentIcon, TaskListSquareLtrRegular,
} from '@fluentui/react-icons'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import { taskHash, toldBy, wholeStanding, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

import { pluginIcon } from '../atoms/node-icon'
import { IconButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { partMatching, sessionsMatching, tasksMatching, titlesMatching } from '../domain/find'
import type { NewWork } from '../domain/new-work'
import { useOpenAddress } from '../hooks/use-open-address'
import { type Search, useSearch } from '../hooks/use-search'
import { FoundRows } from './found-rows'
import { NewWorkForm } from './new-work-form'

export type SwitcherMode = 'Everything' | 'Tasks' | 'Agents' | 'Start new work'

type Props = {
  mode: SwitcherMode
  kind?: NewWork
  tasks: WorkItem[]
  sessions: Session[]
  kinds: NewWork[]
  searches: Search[]
  onMode: (mode: SwitcherMode) => void
  onKind: (kind: NewWork | undefined) => void
  onChat: (address: string) => void
  onClose: () => void
}

const MODES: SwitcherMode[] = ['Everything', 'Tasks', 'Agents', 'Start new work']

const NOTHING_YET: Record<SwitcherMode, string> = {
  'Everything': 'No tasks or agents yet, and no plugin that starts work. Switch one on at the Plugins page.',
  'Tasks': 'No tasks yet.',
  'Agents': 'No agents yet.',
  'Start new work': 'No plugin that starts work is on. Switch on Claude Code or Jira at the Plugins page.',
}

type GroupProps = { title: SwitcherMode; mode: SwitcherMode; amount: number; children: ReactNode }

const Group = ({ title, mode, amount, children }: GroupProps) => amount > 0 && (
  <MenuGroup className="found">
    <MenuGroupHeader className={title === mode ? 'sr-only' : undefined}>{title}</MenuGroupHeader>
    {children}
  </MenuGroup>
)

const Named = ({ icon: Icon, name }: { icon: FluentIcon; name: string }) => (
  <span className="with-icon choice-name">
    <Icon className="muted" fontSize={16} aria-hidden="true" /><span className="wrap">{name}</span>
  </span>
)

export const Switcher = (props: Props) => {
  const { mode, kind, tasks, sessions, kinds, onMode, onKind, onChat, onClose } = props
  const openAddress = useOpenAddress(onChat)
  const made = (address: string | undefined) => {
    onClose()
    if (address) openAddress(address)
  }
  const [text, setText] = useState('')
  const [showsStopped, setShowsStopped] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const stopsAtTheEnds = useArrowNavigationGroup({ axis: 'vertical', circular: false })
  useEffect(() => {
    const frame = requestAnimationFrame(() => search.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [mode, kind])

  const shows = (one: SwitcherMode) => mode === 'Everything' || mode === one
  const foundTasks = shows('Tasks') ? tasksMatching(tasks, text) : []
  const foundAgents = shows('Agents') ? sessionsMatching(sessions, text) : []
  const stopped = text ? 0 : foundAgents.filter(agent => agent.isGone).length
  const listedAgents = foundAgents.filter(agent => text || showsStopped || !agent.isGone)
  const foundKinds = shows('Start new work') ? titlesMatching(kinds, text) : []
  const found = useSearch(props.searches, mode === 'Everything' ? text : '')
  const isEmpty = foundTasks.length + foundAgents.length + foundKinds.length + found.length === 0

  const open = (task: WorkItem) => {
    location.hash = taskHash(task.address, partMatching(task, text)?.id)
    onClose()
  }
  const enterList = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== 'ArrowDown') return
    const first = body.current?.querySelector<HTMLElement>('.choice')
    event.preventDefault()
    if (event.key === 'Enter') first?.click()
    else first?.focus()
  }

  const lists = (
    <div ref={body}>
      <Input ref={search} aria-label="Search" value={text}
        placeholder="Type a task, an agent or what you want to start"
        onChange={(_event, data) => setText(data.value)} onKeyDown={enterList} />
      <MenuList {...stopsAtTheEnds}>
      <Group title="Tasks" mode={mode} amount={foundTasks.length}>
        {foundTasks.map(task => {
          const part = partMatching(task, text)
          return (
            <MenuItem key={task.id} className="choice" onClick={() => open(task)}>
              <Named icon={TaskListSquareLtrRegular} name={titleIn(task.node.label)} />
              <Standing standing={wholeStanding(task)} reason={toldBy(task)} />
              {part && <span className="muted choice-more">{titleIn(part.node.label)}</span>}
            </MenuItem>
          )
        })}
      </Group>
      <Group title="Agents" mode={mode} amount={foundAgents.length}>
        {listedAgents.map(({ address, node, standing }) => (
          <MenuItem key={address} className="choice" onClick={() => onChat(address)}>
            <Named icon={BotRegular} name={node.label} /><Standing standing={standing} words={node.state} />
          </MenuItem>
        ))}
        {stopped > 0 && (
          <MenuItem persistOnClick onClick={() => setShowsStopped(!showsStopped)}>
            {showsStopped ? 'Hide stopped agents' : `Show stopped agents (${stopped})`}
          </MenuItem>
        )}
      </Group>
      <Group title="Start new work" mode={mode} amount={foundKinds.length}>
        {foundKinds.map(one => (
          <MenuItem key={one.key} className="choice" onClick={() => onKind(one)}>
            <Named icon={pluginIcon(one.icon)} name={one.title} /><span className="muted">{one.pluginName}</span>
            <span className="muted choice-more">{one.hint}</span>
          </MenuItem>
        ))}
      </Group>
      <FoundRows found={found} onOpen={made} />
      </MenuList>
      {isEmpty && <p className="muted panel-words">{text ? 'Nothing has this name.' : NOTHING_YET[mode]}</p>}
    </div>
  )

  return (
    <Dialog open onOpenChange={(_event, data) => { if (!data.open) onClose() }}>
      <DialogSurface className="switcher" aria-label="Find or start work">
        <header className="tabs">
          <TabList size="small" selectedValue={mode}
            onTabSelect={(_event, { value }) => onMode(value as SwitcherMode)}>
            {MODES.map(name => <Tab key={name} value={name}>{name}</Tab>)}
          </TabList>
          <span className="push" />
          <IconButton icon={<DismissRegular fontSize={16} />} label="Close" onPress={onClose} />
        </header>
        <div className="switcher-body">
          {kind
            ? <NewWorkForm key={kind.key} kind={kind} onBack={() => onKind(undefined)} onMade={made} />
            : lists}
        </div>
      </DialogSurface>
    </Dialog>
  )
}
