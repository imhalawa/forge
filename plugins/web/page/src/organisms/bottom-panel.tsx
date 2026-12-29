import type { CSSProperties } from 'react'

import { PaneDivider } from '../atoms/pane-divider'
import { type ChatStep, clockOrDay, toolName } from '../domain/chat'
import type { Told } from '../domain/history'
import type { Nested } from '../domain/nesting'
import type { Session } from '../domain/session'
import { usePane } from '../hooks/use-pane'
import { SessionRows } from '../molecules/session-rows'

export type BottomTab = 'Agents' | 'Steps' | 'Activity'

type Props = {
  tab: BottomTab
  isShown: boolean
  agents: Nested[]
  chat?: Session
  steps: ChatStep[]
  told: Told[]
  isToldRead: boolean
  onTab: (tab: BottomTab) => void
  onChat: (address: string) => void
}

const TABS: BottomTab[] = ['Agents', 'Steps', 'Activity']
const HEIGHT = 272

const Steps = ({ chat, steps }: { chat?: Session; steps: ChatStep[] }) => (
  <>
    {chat && <div className="row row-head"><span>Steps of “{chat.node.label}”, newest first</span></div>}
    {steps.toReversed().map(({ at, tool, about }, index) => (
      <div key={index} className="row steps-grid">
        <span className="code-text muted">{clockOrDay(at)}</span>
        <span>{toolName(tool)}</span>
        <span className="code-text wrap">{about}</span>
      </div>
    ))}
    {steps.length === 0 && <p className="muted panel-words">{chat ? 'No steps yet.' : 'No agent is chosen.'}</p>}
  </>
)

const Activity = ({ told }: { told: Told[] }) => (
  <>
    {told.map(({ id, at, text }) => (
      <div key={id} className="row activity-grid">
        <span className="code-text muted">{clockOrDay(at)}</span>
        <span className="wrap">{text}</span>
      </div>
    ))}
    {told.length === 0 && <p className="muted panel-words">Nothing happened yet.</p>}
  </>
)

export const BottomPanel = (props: Props) => {
  const { tab, isShown, agents, chat, steps, told, isToldRead, onTab, onChat } = props
  const pane = usePane('bottom', HEIGHT, 'height').sized()
  if (!isShown) return null

  return (
    <section className="bottom" aria-label="Agents and activity"
      style={{ '--bottom-height': `${pane.width}px` } as CSSProperties}>
      <PaneDivider pane={pane} edge="top" label="Height of the bottom panel" />
      <header className="tabs">
        {TABS.map(name => (
          <button key={name} type="button" className="tab" aria-pressed={name === tab} data-current={name === tab}
            onClick={() => onTab(name)}>
            {name}
          </button>
        ))}
      </header>
      <div className="bottom-body">
        {tab === 'Agents' && agents.length > 0 && (
          <SessionRows agents={agents} chosen={chat?.address} onPick={onChat} />
        )}
        {tab === 'Agents' && agents.length === 0 && <p className="muted panel-words">No agent works on this.</p>}
        {tab === 'Steps' && <Steps chat={chat} steps={steps} />}
        {tab === 'Activity' && isToldRead && <Activity told={told} />}
      </div>
    </section>
  )
}
