import { Button, Link } from '@fluentui/react-components'
import type { Status } from '@imhalawa/forge-sdk/contributes'
import { BotRegular, ErrorCircleRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import type { Session } from '@imhalawa/forge-sdk/work/session'

import type { Failure } from '../core-client/core-client'
import type { Added } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import { StatusItem } from './status-item'

type Props = {
  plugins: PluginOverview[]
  problem?: Failure
  bell: ReactNode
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
  const { plugins, problem, bell, sessions, waiting, onAgents, items, onReveal } = props
  const broken = plugins.filter(plugin => plugin.state === 'failed')

  return (
    <footer className="status-bar">
      <Button appearance="subtle" size="small" className="press agents" icon={<BotRegular />}
        onClick={onAgents}>
        {agentWords(sessions, waiting)}
      </Button>
      {items.map(item => <StatusItem key={item.key} item={item} onReveal={onReveal} />)}
      {problem
        && (
          <span className="with-icon bad down" role="alert">
            <ErrorCircleRegular fontSize={16} aria-hidden="true" />{problem.message} {problem.fix}
          </span>
        )}
      <span className="push" />
      {broken.map(({ id, name }) => (
        <Link key={id} href="#/plugins" className="with-icon bad">
          <ErrorCircleRegular fontSize={16} aria-hidden="true" />{name} failed
        </Link>
      ))}
      {bell}
    </footer>
  )
}
