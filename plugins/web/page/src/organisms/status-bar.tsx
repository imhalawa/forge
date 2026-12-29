import { ErrorCircleRegular } from '@fluentui/react-icons'

import type { Failure } from '../core-client/core-client'
import type { PluginOverview } from '../domain/plugin'

type Props = { plugins: PluginOverview[]; problem?: Failure }

export const StatusBar = ({ plugins, problem }: Props) => {
  const broken = plugins.filter(plugin => plugin.state === 'failed')
  if (!problem && broken.length === 0) return null

  return (
    <footer className="status-bar">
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
    </footer>
  )
}
