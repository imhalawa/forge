import { Button, Link } from '@fluentui/react-components'
import type { Status } from '@imhalawa/forge-sdk/contributes'
import { ErrorCircleRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'

import type { Failure } from '../core-client/core-client'
import type { Added } from '../domain/contributions'
import type { PluginOverview } from '../domain/plugin'
import { Shortcuts } from '../molecules/shortcuts'
import { StatusItem } from './status-item'

type Props = {
  plugins: PluginOverview[]
  problem?: Failure
  bell: ReactNode
  waiting: number
  onWaiting: () => void
  items: Added<Status>[]
  onReveal: (view: string) => void
}

export const StatusBar = (props: Props) => {
  const { plugins, problem, bell, waiting, onWaiting, items, onReveal } = props
  const broken = plugins.filter(plugin => plugin.state === 'failed')

  return (
    <footer className="status-bar">
      {items.map(item => <StatusItem key={item.key} item={item} onReveal={onReveal} />)}
      {waiting > 0 && (
        <Button appearance="subtle" size="small" className="press" onClick={onWaiting}>
          {waiting === 1 ? '1 needs your action' : `${waiting} need your action`}
        </Button>
      )}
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
      <Shortcuts />
      {bell}
    </footer>
  )
}
