import type { Status } from '@imhalawa/forge-sdk/contributes'
import { BotRegular, ErrorCircleRegular } from '@fluentui/react-icons'

import { PAGE_ICONS } from '../atoms/page-icons'
import type { Failure } from '../core-client/core-client'
import type { Added } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import type { Session } from '../domain/session'
import { StatusItem } from './status-item'

type Props = {
  plugins: PluginOverview[]
  problem?: Failure
  newsAmount: number
  isNewsShown: boolean
  sessions: Session[]
  waiting: number
  onAgents: () => void
  items: Added<Status>[]
  onReveal: (view: string) => void
}

const agentWords = (sessions: Session[], waiting: number): string => {
  const working = sessions.filter(session => session.standing === 'working').length
  const words = working === 1 ? '1 agent working' : `${working || 'No'} agents working`
  if (waiting === 0) return words
  return waiting === 1 ? `${words}, 1 needs you` : `${words}, ${waiting} need you`
}

export const StatusBar = (props: Props) => {
  const { plugins, problem, newsAmount, isNewsShown, sessions, waiting, onAgents, items, onReveal } = props
  const broken = plugins.filter(plugin => plugin.state === 'failed')
  const newsLabel = newsAmount > 0 ? `News, ${newsAmount} unread` : 'News'

  return (
    <footer className="status-bar">
      <button type="button" className="with-icon agents" onClick={onAgents}>
        <BotRegular fontSize={16} aria-hidden="true" />{agentWords(sessions, waiting)}
      </button>
      {items.map(item => <StatusItem key={item.key} item={item} onReveal={onReveal} />)}
      {problem
        && (
          <span className="with-icon bad down" role="alert">
            <ErrorCircleRegular fontSize={16} aria-hidden="true" />{problem.message} {problem.fix}
          </span>
        )}
      <span className="push" />
      {broken.map(({ id, name }) => (
        <a key={id} href="#/plugins" className="with-icon bad">
          <ErrorCircleRegular fontSize={16} aria-hidden="true" />{name} failed
        </a>
      ))}
      <a href="#/notices" className="with-icon news" aria-label={newsLabel} title={newsLabel}
        aria-current={isNewsShown ? 'page' : undefined}>
        <PAGE_ICONS.notices className={newsAmount > 0 ? 'attention' : undefined} fontSize={16} aria-hidden="true" />
        {newsAmount > 0 && <span>{newsAmount}</span>}
      </a>
    </footer>
  )
}
