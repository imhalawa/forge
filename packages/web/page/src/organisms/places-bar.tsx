import { Tooltip } from '@fluentui/react-components'
import type { ReactNode } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import { PAGE_ICONS } from '../atoms/page-icons'
import type { ViewTab } from '../domain/manifest-facts'

type Props = {
  current: string
  views: ViewTab[]
  workHash: string
}

type PlaceProps = { href: string; isCurrent: boolean; icon: ReactNode; name: string }

const Place = ({ href, isCurrent, icon, name }: PlaceProps) => (
  <Tooltip content={name} relationship="label" positioning="after">
    <a href={href} aria-current={isCurrent ? 'page' : undefined}>{icon}</a>
  </Tooltip>
)

export const PlacesBar = ({ current, views, workHash }: Props) => (
  <nav className="places" aria-label="Pages">
    <Place href="#/home" name="Home" isCurrent={current === 'home'}
      icon={<PAGE_ICONS.home fontSize={20} aria-hidden="true" />} />
    <Place href={workHash} name="Work" isCurrent={current === 'work'}
      icon={<PAGE_ICONS.work fontSize={20} aria-hidden="true" />} />
    {views.map(({ address, title, icon }) => {
      const Icon = pluginIcon(icon)
      return (
        <Place key={address} href={`#/view/${encodeURIComponent(address)}`} name={title}
          isCurrent={current === address} icon={<Icon fontSize={20} aria-hidden="true" />} />
      )
    })}
    <Place href="#/plugins" name="Plugins" isCurrent={current === 'plugins'}
      icon={<PAGE_ICONS.plugins fontSize={20} aria-hidden="true" />} />
  </nav>
)
