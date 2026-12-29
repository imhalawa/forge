import { Button } from '@fluentui/react-components'
import type { Status } from '@imhalawa/forge-sdk/contributes'

import { pluginIcon } from '../atoms/node-icon'
import type { Added } from '../domain/contributions'
import { useCount } from '../hooks/use-count'

type Props = { item: Added<Status>; onReveal: (view: string) => void }

export const StatusItem = ({ item, onReveal }: Props) => {
  const { count, isBroken } = useCount(item.query, item.key)
  if (isBroken) return <span className="bad">{item.pluginName}: its status cannot be read</span>
  if (!count) return null

  const words = count.text ?? String(count.amount)
  const { view, icon } = item
  const Icon = icon ? pluginIcon(icon) : undefined
  const mark = Icon && <Icon fontSize={16} aria-hidden="true" />
  if (!view) return <span className="with-icon">{mark}{words}</span>
  return (
    <Button appearance="transparent" size="small" className="press status-item" icon={mark}
      onClick={() => onReveal(view)}>
      {words}
    </Button>
  )
}
