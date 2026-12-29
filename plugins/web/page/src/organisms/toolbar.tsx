import { AddRegular, BotRegular, ChevronDownRegular, SearchRegular } from '@fluentui/react-icons'

import { withCommandKey } from '../domain/keys'
import type { Session } from '../domain/session'

type Props = {
  title: string
  sessions: Session[]
  waiting: number
  onSwitch: () => void
  onStart: () => void
  onAgents: () => void
}

const SWITCH_KEYS = withCommandKey('K')

const agentWords = (sessions: Session[], waiting: number): string => {
  const working = sessions.filter(session => session.standing === 'working').length
  const words = working === 1 ? '1 agent working' : `${working || 'No'} agents working`
  if (waiting === 0) return words
  return waiting === 1 ? `${words}, 1 needs you` : `${words}, ${waiting} need you`
}

export const Toolbar = ({ title, sessions, waiting, onSwitch, onStart, onAgents }: Props) => (
  <header className="toolbar">
    <span className="brand">Forge</span>
    <button type="button" className="button quiet" aria-label={`Find or switch. Now: ${title}`} onClick={onSwitch}>
      <SearchRegular fontSize={16} aria-hidden="true" />
      <span className="cut">{title}</span>
      <ChevronDownRegular fontSize={16} aria-hidden="true" />
      <kbd className="muted wide-only">{SWITCH_KEYS}</kbd>
    </button>
    <button type="button" className="button quiet wide-only" onClick={onAgents}>
      <BotRegular fontSize={16} aria-hidden="true" />{agentWords(sessions, waiting)}
    </button>
    <button type="button" className="button main" aria-label="Start new work" onClick={onStart}>
      <AddRegular fontSize={16} aria-hidden="true" />
      <span className="wide-only">Start new work</span><span className="narrow-only">New</span>
    </button>
  </header>
)
