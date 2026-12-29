import { Button } from '@fluentui/react-components'
import type { Status } from '@imhalawa/forge-sdk/contributes'

import type { Added } from '../domain/contributions'
import { useCount } from '../hooks/use-count'

type Props = { item: Added<Status>; onReveal: (view: string) => void }

export const StatusItem = ({ item, onReveal }: Props) => {
  const { count, isBroken } = useCount(item.query, item.key)
  if (isBroken) return <span className="bad">{item.pluginName}: its status cannot be read</span>
  if (!count) return null

  const words = count.text ?? String(count.amount)
  const { view } = item
  if (!view) return <span>{words}</span>
  return (
    <Button appearance="transparent" size="small" className="press status-item" onClick={() => onReveal(view)}>
      {words}
    </Button>
  )
}
