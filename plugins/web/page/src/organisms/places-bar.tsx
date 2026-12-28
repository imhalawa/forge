import { AlertRegular, HomeRegular, PlugConnectedRegular, TaskListSquareLtrRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import type { ViewTab } from '../domain/manifest-facts'

type Props = {
  current: string
  views: ViewTab[]
  workHash: string
  newsAmount: number
}

type PlaceProps = { href: string; isCurrent: boolean; icon: ReactNode; children: ReactNode }

const Place = ({ href, isCurrent, icon, children }: PlaceProps) => (
  <a href={href} aria-current={isCurrent ? 'page' : undefined}>{icon}<span>{children}</span></a>
)

export const PlacesBar = ({ current, views, workHash, newsAmount }: Props) => (
  <nav className="places" aria-label="Pages">
    <Place href="#/home" isCurrent={current === 'home'} icon={<HomeRegular fontSize={20} aria-hidden="true" />}>
      Home
    </Place>
    <Place href={workHash} isCurrent={current === 'work'}
      icon={<TaskListSquareLtrRegular fontSize={20} aria-hidden="true" />}>
      Work
    </Place>
    {views.map(({ address, title, icon }) => {
      const Icon = pluginIcon(icon)
      return (
        <Place key={address} href={`#/view/${encodeURIComponent(address)}`} isCurrent={current === address}
          icon={<Icon fontSize={20} aria-hidden="true" />}>
          {title}
        </Place>
      )
    })}
    <Place href="#/plugins" isCurrent={current === 'plugins'}
      icon={<PlugConnectedRegular fontSize={20} aria-hidden="true" />}>
      Plugins
    </Place>
    <Place href="#/notices" isCurrent={current === 'notices'}
      icon={<AlertRegular className={newsAmount > 0 ? 'attention' : undefined} fontSize={20} aria-hidden="true" />}>
      News{newsAmount > 0 && ` (${newsAmount})`}
    </Place>
  </nav>
)
