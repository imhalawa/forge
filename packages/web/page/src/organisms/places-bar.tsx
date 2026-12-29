import { Tooltip } from '@fluentui/react-components'
import type { RibbonItem } from '@imhalawa/forge-sdk/contributes'
import type { ReactNode } from 'react'

import { pluginIcon } from '../atoms/node-icon'
import { PAGE_ICONS } from '../atoms/page-icons'
import type { Added } from '../domain/contributions'
import { countProblem } from '../domain/drawable-rows'
import { useAsked } from '../hooks/use-asked'

type Props = {
  current: string
  ribbon: Added<RibbonItem>[]
  workHash: string
  shown?: string
  onContainer: (key: string) => void
}

type PlaceProps = { href: string; isCurrent: boolean; icon: ReactNode; name: string; onPress?: () => void }

const Place = ({ href, isCurrent, icon, name, onPress }: PlaceProps) => (
  <Tooltip content={name} relationship="label" positioning="after">
    <a href={href} aria-current={isCurrent ? 'page' : undefined} onClick={onPress}>{icon}</a>
  </Tooltip>
)

type Count = { amount: number; text?: string }

const useBadge = ({ badge, key }: Added<RibbonItem>): { words?: string; amount: number } => {
  const asked = useAsked<Count>(badge ? 'request' : undefined, { name: badge, address: key }, true)
  if (asked.problem || (asked.value !== undefined && countProblem(asked.value))) {
    return { words: 'its count cannot be read', amount: 0 }
  }
  const { amount = 0, text } = asked.value ?? {}
  return amount > 0 ? { words: text ?? String(amount), amount } : { amount: 0 }
}

type PluginProps = Pick<Props, 'current' | 'shown' | 'onContainer'> & { item: Added<RibbonItem> }

const PluginPlace = ({ item, current, shown, onContainer }: PluginProps) => {
  const { words, amount } = useBadge(item)
  const Icon = pluginIcon(item.icon)
  const name = words ? `${item.title}, ${words}` : item.title
  const icon = (
    <>
      <Icon fontSize={20} aria-hidden="true" />
      {amount > 0 && <span className="badge" aria-hidden="true">{amount}</span>}
    </>
  )
  const open = () => item.left && onContainer(item.left)
  if (item.page) {
    return (
      <Place href={`#/view/${encodeURIComponent(item.page)}`} isCurrent={current === item.page} name={name}
        icon={icon} onPress={open} />
    )
  }
  return (
    <Tooltip content={name} relationship="label" positioning="after">
      <button type="button" aria-pressed={shown === item.left} onClick={open}>{icon}</button>
    </Tooltip>
  )
}

export const PlacesBar = ({ current, ribbon, workHash, ...plugin }: Props) => (
  <nav className="places" aria-label="Pages">
    <Place href="#/home" name="Home" isCurrent={current === 'home'}
      icon={<PAGE_ICONS.home fontSize={20} aria-hidden="true" />} />
    <Place href={workHash} name="Work" isCurrent={current === 'work'}
      icon={<PAGE_ICONS.work fontSize={20} aria-hidden="true" />} />
    {ribbon.map(item => <PluginPlace key={item.key} item={item} current={current} {...plugin} />)}
    <Place href="#/plugins" name="Plugins" isCurrent={current === 'plugins'}
      icon={<PAGE_ICONS.plugins fontSize={20} aria-hidden="true" />} />
  </nav>
)
