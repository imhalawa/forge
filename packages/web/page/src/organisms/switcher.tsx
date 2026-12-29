import { Dialog, DialogSurface } from '@fluentui/react-components'
import {
  BotRegular, DismissRegular, type FluentIcon, TaskListSquareLtrRegular,
} from '@fluentui/react-icons'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import { IconButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { partMatching, sessionsMatching, tasksMatching, titlesMatching } from '../domain/find'
import { titleIn } from '../domain/item-name'
import type { NewWork } from '../domain/new-work'
import { taskHash } from '../domain/open-pages'
import type { Session } from '../domain/session'
import { toldBy, wholeStanding, type WorkItem } from '../domain/work-item'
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
  <section className="found"><h2 className={title === mode ? 'sr-only' : undefined}>{title}</h2>{children}</section>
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
  const body = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => search.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [mode, kind])

  const shows = (one: SwitcherMode) => mode === 'Everything' || mode === one
  const foundTasks = shows('Tasks') ? tasksMatching(tasks, text) : []
  const foundAgents = shows('Agents') ? sessionsMatching(sessions, text) : []
  const foundKinds = shows('Start new work') ? titlesMatching(kinds, text) : []
  const found = useSearch(props.searches, mode === 'Everything' ? text : '')
  const isEmpty = foundTasks.length + foundAgents.length + foundKinds.length + found.length === 0

  const open = (task: WorkItem) => {
    location.hash = taskHash(task.address, partMatching(task, text)?.id)
    onClose()
  }
  const move = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const choices = [...(body.current?.querySelectorAll<HTMLElement>('.choice') ?? [])]
    const isInSearch = event.target instanceof HTMLInputElement
    if (event.key === 'Enter' && isInSearch) choices[0]?.click()
    if (!step) return

    event.preventDefault()
    const at = choices.indexOf(document.activeElement as HTMLElement)
    choices[Math.max(0, at + step)]?.focus()
  }

  const lists = (
    <div ref={body} onKeyDown={move}>
      <input ref={search} className="field" aria-label="Search" value={text}
        placeholder="Type a task, an agent or what you want to start" onChange={event => setText(event.target.value)} />
      <Group title="Tasks" mode={mode} amount={foundTasks.length}>
        {foundTasks.map(task => {
          const part = partMatching(task, text)
          return (
            <button key={task.id} type="button" className="choice" onClick={() => open(task)}>
              <Named icon={TaskListSquareLtrRegular} name={titleIn(task.node.label)} />
              <Standing standing={wholeStanding(task)} reason={toldBy(task)} />
              {part && <span className="muted choice-more">{titleIn(part.node.label)}</span>}
            </button>
          )
        })}
      </Group>
      <Group title="Agents" mode={mode} amount={foundAgents.length}>
        {foundAgents.map(({ address, node, standing }) => (
          <button key={address} type="button" className="choice" onClick={() => onChat(address)}>
            <Named icon={BotRegular} name={node.label} /><Standing standing={standing} words={node.state} />
          </button>
        ))}
      </Group>
      <Group title="Start new work" mode={mode} amount={foundKinds.length}>
        {foundKinds.map(one => (
          <button key={one.key} type="button" className="choice" onClick={() => onKind(one)}>
            <Named icon={pluginIcon(one.icon)} name={one.title} /><span className="muted">{one.pluginName}</span>
            <span className="muted choice-more">{one.hint}</span>
          </button>
        ))}
      </Group>
      <FoundRows found={found} onOpen={made} />
      {isEmpty && <p className="muted panel-words">{text ? 'Nothing has this name.' : NOTHING_YET[mode]}</p>}
    </div>
  )

  return (
    <Dialog open onOpenChange={(_event, data) => { if (!data.open) onClose() }}>
      <DialogSurface className="switcher" aria-label="Find or start work">
        <header className="tabs">
          {MODES.map(name => (
            <button key={name} type="button" className="tab" aria-pressed={name === mode} data-current={name === mode}
              onClick={() => onMode(name)}>
              {name}
            </button>
          ))}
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
