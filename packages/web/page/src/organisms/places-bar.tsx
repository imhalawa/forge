import { Button, Tooltip } from '@fluentui/react-components'
import type { RibbonItem, View } from '@imhalawa/forge-sdk/contributes'
import type { ReactNode } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import { PAGE_ICONS } from '../atoms/page-icons'
import type { Added } from '../domain/contributions'
import { ribbonHash } from '../domain/module-views'
import { useCount } from '../hooks/use-count'

type Props = {
  current: string
  ribbon: Added<RibbonItem>[]
  views: Added<View>[]
  pages: { hash: string }[]
  home?: Added<View>
  shown?: string
  onContainer: (key: string, hasOwnPage?: boolean) => void
}

type PlaceProps = { href: string; isCurrent: boolean; icon: ReactNode; name: string; onPress?: () => void }

const Place = ({ href, isCurrent, icon, name, onPress }: PlaceProps) => (
  <Tooltip content={name} relationship="label" positioning="after">
    <Button as="a" appearance="subtle" href={href} aria-current={isCurrent ? 'page' : undefined} onClick={onPress}>
      {icon}
    </Button>
  </Tooltip>
)

type PluginProps = Pick<Props, 'current' | 'shown' | 'onContainer' | 'views' | 'pages'> & { item: Added<RibbonItem> }

const PluginPlace = ({ item, current, shown, onContainer, views, pages }: PluginProps) => {
  const { count, isBroken } = useCount(item.badge, item.key)
  const amount = count?.amount ?? 0
  const counted = amount > 0 ? count?.text ?? String(amount) : undefined
  const words = isBroken ? 'its count cannot be read' : counted
  const Icon = pluginIcon(item.icon)
  const name = words ? `${item.title}, ${words}` : item.title
  const icon = (
    <>
      <Icon fontSize={20} aria-hidden="true" />
      {amount > 0 && <span className="badge" aria-hidden="true">{amount}</span>}
    </>
  )
  const open = () => item.left && onContainer(item.left, item.page !== undefined)
  if (item.page) {
    return (
      <Place href={ribbonHash(views.find(view => view.key === item.page), item.page, pages)} name={name} icon={icon}
        isCurrent={current === item.page} onPress={open} />
    )
  }
  return (
    <Tooltip content={name} relationship="label" positioning="after">
      <Button appearance="subtle" aria-pressed={shown === item.left} onClick={open}>{icon}</Button>
    </Tooltip>
  )
}

export const PlacesBar = ({ current, ribbon, home, ...plugin }: Props) => (
  <nav className="places" aria-label="Pages">
    {home && (
      <Place href="#/home" name={home.title} isCurrent={current === home.key}
        icon={<PAGE_ICONS.home fontSize={20} aria-hidden="true" />} />
    )}
    {ribbon.map(item => <PluginPlace key={item.key} item={item} current={current} {...plugin} />)}
    <Place href="#/plugins" name="Plugins" isCurrent={current === 'plugins'}
      icon={<PAGE_ICONS.plugins fontSize={20} aria-hidden="true" />} />
  </nav>
)
