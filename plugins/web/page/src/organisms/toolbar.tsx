import { AddRegular, BotRegular, ChevronDownRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons'

import type { Session } from '../domain/session'

type Props = {
  title: string
  sessions: Session[]
  onSwitch: () => void
  onStart: () => void
  onAgents: () => void
}

const isMac = navigator.platform.startsWith('Mac')
const SWITCH_KEYS = isMac ? '⌘K' : 'Ctrl K'

const agentWords = (sessions: Session[]): string => {
  const working = sessions.filter(session => session.standing === 'working').length
  const asking = sessions.filter(session => session.standing === 'needsYou').length
  const words = working === 1 ? '1 agent working' : `${working || 'No'} agents working`
  if (asking === 0) return words
  return asking === 1 ? `${words}, 1 waits for you` : `${words}, ${asking} wait for you`
}

export const Toolbar = ({ title, sessions, onSwitch, onStart, onAgents }: Props) => (
  <header className="toolbar">
    <a className="brand" href="#/home">Forge</a>
    <button type="button" className="tool-button" aria-label={`Find or switch. Now: ${title}`} onClick={onSwitch}>
      <TaskListSquareLtrRegular fontSize={16} aria-hidden="true" />
      <span className="cut">{title}</span>
      <ChevronDownRegular fontSize={16} aria-hidden="true" />
      <kbd className="muted wide-only">{SWITCH_KEYS}</kbd>
    </button>
    <span className="push" />
    <button type="button" className="tool-button wide-only" onClick={onAgents}>
      <BotRegular fontSize={16} aria-hidden="true" />{agentWords(sessions)}
    </button>
    <button type="button" className="button main" aria-label="Start new work" onClick={onStart}>
      <AddRegular fontSize={16} aria-hidden="true" />
      <span className="wide-only">Start new work</span><span className="narrow-only">New</span>
    </button>
  </header>
)
