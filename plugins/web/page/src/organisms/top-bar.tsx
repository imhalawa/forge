import { Badge } from '@fluentui/react-components'
import { AlertRegular, PlugConnectedRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import type { ViewTab } from '../library/manifest-facts'

type Props = {
  current: string
  views: ViewTab[]
  amount: number
}

type TabProps = { href: string; isCurrent: boolean; children: ReactNode }

const Tab = ({ href, isCurrent, children }: TabProps) => (
  <a href={href} aria-current={isCurrent ? 'page' : undefined}>{children}</a>
)

export const TopBar = ({ current, views, amount }: Props) => (
  <header className="top">
    <nav aria-label="Pages">
      {views.map(({ address, title, icon }) => {
        const Icon = pluginIcon(icon)
        return (
          <Tab key={address} href={`#/view/${encodeURIComponent(address)}`} isCurrent={current === address}>
            <Icon fontSize={20} aria-hidden="true" />{title}
          </Tab>
        )
      })}
      <Tab href="#/plugins" isCurrent={current === 'plugins'}>
        <PlugConnectedRegular fontSize={20} aria-hidden="true" />Plugins
      </Tab>
      <Tab href="#/notices" isCurrent={current === 'notices'}>
        <AlertRegular fontSize={20} aria-hidden="true" />Notices
        {amount > 0 && (
          <Badge size="large" appearance="tint" color="warning" aria-label={`${amount} notices`}>{amount}</Badge>
        )}
      </Tab>
    </nav>
  </header>
)
