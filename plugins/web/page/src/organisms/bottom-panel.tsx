import { ChevronDownRegular, ChevronUpRegular } from '@fluentui/react-icons'

import { IconButton } from '../atoms/press-button'
import { type ChatStep, clockOrDay } from '../domain/chat'
import type { Told } from '../domain/history'
import type { Nested } from '../domain/nesting'
import { pluginOf } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import type { Session } from '../domain/session'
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
  plugins: PluginOverview[]
  onTab: (tab: BottomTab) => void
  onFlip: () => void
  onChat: (address: string) => void
}

const TABS: BottomTab[] = ['Agents', 'Steps', 'Activity']

const Steps = ({ chat, steps }: { chat?: Session; steps: ChatStep[] }) => (
  <>
    {chat && <div className="row row-head"><span>Steps of “{chat.node.label}”, newest first</span></div>}
    {steps.toReversed().map(({ at, tool, about }, index) => (
      <div key={index} className="row steps-grid">
        <span className="code-text muted">{clockOrDay(at)}</span>
        <span>{tool}</span>
        <span className="code-text wrap">{about}</span>
      </div>
    ))}
    {steps.length === 0 && <p className="muted panel-words">{chat ? 'No steps yet.' : 'No agent is chosen.'}</p>}
  </>
)

const Activity = ({ told, plugins }: { told: Told[]; plugins: PluginOverview[] }) => (
  <>
    {told.map(({ id, at, address, text }) => (
      <div key={id} className="row activity-grid">
        <span className="code-text muted">{clockOrDay(at)}</span>
        <span className="muted">{address && pluginOf(address, plugins)}</span>
        <span className="wrap">{text}</span>
      </div>
    ))}
    {told.length === 0 && <p className="muted panel-words">Nothing happened yet.</p>}
  </>
)

export const BottomPanel = (props: Props) => {
  const { tab, isShown, agents, chat, steps, told, isToldRead, plugins, onTab, onFlip, onChat } = props
  const flipLabel = isShown ? 'Hide this panel' : 'Show this panel'

  return (
    <section className="bottom" aria-label="Agents and activity" data-shown={isShown}>
      <header className="tabs">
        {TABS.map(name => (
          <button key={name} type="button" className="tab" aria-pressed={isShown && name === tab}
            data-current={isShown && name === tab} onClick={() => onTab(name)}>
            {name}
          </button>
        ))}
        <span className="push" />
        <IconButton icon={isShown ? <ChevronDownRegular fontSize={16} /> : <ChevronUpRegular fontSize={16} />}
          label={flipLabel} onPress={onFlip} />
      </header>
      {isShown && (
        <div className="bottom-body">
          {tab === 'Agents' && agents.length > 0 && (
            <SessionRows agents={agents} chosen={chat?.address} onPick={onChat} />
          )}
          {tab === 'Agents' && agents.length === 0 && <p className="muted panel-words">No agent works on this.</p>}
          {tab === 'Steps' && <Steps chat={chat} steps={steps} />}
          {tab === 'Activity' && isToldRead && <Activity told={told} plugins={plugins} />}
        </div>
      )}
    </section>
  )
}
