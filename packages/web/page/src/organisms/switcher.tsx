import {
  Dialog, DialogSurface, Input, MenuGroup, MenuGroupHeader, MenuItem, MenuList, Tab, TabList,
  useArrowNavigationGroup,
} from '@fluentui/react-components'
import {
  BotRegular, DismissRegular, type FluentIcon,
} from '@fluentui/react-icons'
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Session } from '@imhalawa/forge-sdk/work/session'

import { pluginIcon } from '../atoms/node-icon'
import { IconButton } from '../atoms/press-button'
import { Standing } from '../atoms/standing'
import { sessionsMatching, titlesMatching } from '../domain/find'
import type { NewWork } from '../domain/new-work'
import { useOpenAddress } from '../hooks/use-open-address'
import { type Search, useSearch } from '../hooks/use-search'
import { FoundRows } from './found-rows'
import { NewWorkForm } from './new-work-form'

export type SwitcherMode = string

type Props = {
  mode: SwitcherMode
  kind?: NewWork
  sessions: Session[]
  kinds: NewWork[]
  searches: Search[]
  onMode: (mode: SwitcherMode) => void
  onKind: (kind: NewWork | undefined) => void
  onChat: (address: string) => void
  onClose: () => void
}

const NOTHING_YET: Record<string, string> = {
  'All': 'No tasks or agents yet. On the Plugins page, enable a plugin that creates them.',
  'Agents': 'No agents yet.',
  'New': 'To create tasks or agents, enable a plugin for them on the Plugins page.',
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
  const { mode, kind, sessions, kinds, onMode, onKind, onChat, onClose } = props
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

  const shows = (one: SwitcherMode) => mode === 'All' || mode === one
  const foundAgents = shows('Agents') ? sessionsMatching(sessions, text) : []
  const stopped = text ? 0 : foundAgents.filter(agent => agent.isGone).length
  const listedAgents = foundAgents.filter(agent => text || showsStopped || !agent.isGone)
  const foundKinds = shows('New') ? titlesMatching(kinds, text) : []
  const { found, isPending } = useSearch(props.searches.filter(search => shows(search.title)), text)
  const isEmpty = !isPending && foundAgents.length + foundKinds.length + found.length === 0

  const isEnterHeld = useRef(false)
  const firstChoice = () => body.current?.querySelector<HTMLElement>('.choice')
  useEffect(() => {
    if (isPending || !isEnterHeld.current) return
    isEnterHeld.current = false
    firstChoice()?.click()
  }, [isPending])

  const openFound = (address: string, url?: string) => {
    if (!url?.startsWith('#/')) return made(address)
    location.hash = url
    onClose()
  }
  const modes = ['All', ...props.searches.map(search => search.title), 'Agents', 'New']
  const nothing = NOTHING_YET[mode] ?? `No ${mode.toLowerCase()} yet.`
  const enterList = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== 'ArrowDown') return
    event.preventDefault()
    if (isPending) isEnterHeld.current = event.key === 'Enter'
    else if (event.key === 'Enter') firstChoice()?.click()
    else firstChoice()?.focus()
  }

  const lists = (
    <div ref={body}>
      <Input ref={search} aria-label="Search" value={text}
        placeholder="Search tasks, agents and actions"
        onKeyDown={enterList}
        onChange={(_event, data) => {
          isEnterHeld.current = false
          setText(data.value)
        }} />
      <MenuList {...stopsAtTheEnds}>
      <FoundRows found={found} shown={mode} onOpen={openFound} />
      <Group title="Agents" mode={mode} amount={foundAgents.length}>
        {listedAgents.map(({ address, node, standing }) => (
          <MenuItem key={address} className="choice" onClick={() => onChat(address)}>
            <Named icon={BotRegular} name={node.label} /><Standing standing={standing} words={node.state} />
          </MenuItem>
        ))}
        {stopped > 0 && (
          <MenuItem persistOnClick onClick={() => setShowsStopped(!showsStopped)}>
            {showsStopped ? 'Hide inactive agents' : `Show inactive agents (${stopped})`}
          </MenuItem>
        )}
      </Group>
      <Group title="New" mode={mode} amount={foundKinds.length}>
        {foundKinds.map(one => (
          <MenuItem key={one.key} className="choice" onClick={() => onKind(one)}>
            <Named icon={pluginIcon(one.icon)} name={one.title} /><span className="muted">{one.pluginName}</span>
            <span className="muted choice-more">{one.hint}</span>
          </MenuItem>
        ))}
      </Group>
      </MenuList>
      {isEmpty && <p className="muted panel-words">{text ? 'No results.' : nothing}</p>}
    </div>
  )

  return (
    <Dialog open onOpenChange={(_event, data) => { if (!data.open) onClose() }}>
      <DialogSurface className="switcher" aria-label="Search or create">
        <header className="tabs">
          <TabList size="small" selectedValue={mode}
            onTabSelect={(_event, { value }) => onMode(value as SwitcherMode)}>
            {modes.map(name => <Tab key={name} value={name}>{name}</Tab>)}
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
