import { ErrorCircleRegular } from '@fluentui/react-icons'

import type { Failure } from '../core-client/core-client'
import type { PluginOverview } from '../domain/plugin'

type Props = { plugins: PluginOverview[]; problem?: Failure }

export const StatusBar = ({ plugins, problem }: Props) => {
  const running = plugins.filter(plugin => plugin.state === 'running').length
  const broken = plugins.filter(plugin => plugin.state === 'failed')

  return (
    <footer className="status-bar">
      {problem
        ? (
          <span className="with-icon bad down" role="alert">
            <ErrorCircleRegular fontSize={16} aria-hidden="true" />{problem.message} {problem.fix}
          </span>
        )
        : <span>Forge is running</span>}
      <span className="push" />
      <a href="#/plugins">{running === 1 ? '1 plugin working' : `${running} plugins working`}</a>
      {broken.map(({ id, name }) => (
        <a key={id} href="#/plugins" className="with-icon bad">
          <ErrorCircleRegular fontSize={16} aria-hidden="true" />{name} stopped working
        </a>
      ))}
    </footer>
  )
}
