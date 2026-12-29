import { ErrorCircleRegular } from '@fluentui/react-icons'

import { PAGE_ICONS } from '../atoms/page-icons'
import type { Failure } from '../core-client/core-client'
import type { PluginOverview } from '../domain/plugin'

type Props = { plugins: PluginOverview[]; problem?: Failure; newsAmount: number; isNewsShown: boolean }

export const StatusBar = ({ plugins, problem, newsAmount, isNewsShown }: Props) => {
  const broken = plugins.filter(plugin => plugin.state === 'failed')
  const newsLabel = newsAmount > 0 ? `News, ${newsAmount} unread` : 'News'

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
      <a href="#/notices" className="with-icon news" aria-label={newsLabel} title={newsLabel}
        aria-current={isNewsShown ? 'page' : undefined}>
        <PAGE_ICONS.notices className={newsAmount > 0 ? 'attention' : undefined} fontSize={16} aria-hidden="true" />
        {newsAmount > 0 && <span>{newsAmount}</span>}
      </a>
    </footer>
  )
}
