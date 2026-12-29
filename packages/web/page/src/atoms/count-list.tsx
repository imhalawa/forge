import { Badge } from '@fluentui/react-components'
import type { Count } from '@imhalawa/forge-sdk/work/tree-node'
import { iconOf } from './node-icon'

export const CountList = ({ counts = [] }: { counts?: Count[] }) => (
  <>
    {counts.map((count, index) => {
      const Icon = iconOf(count.icon)
      return (
        <Badge appearance="ghost" key={index} className="count" title={count.label}>
          {Icon && <Icon fontSize={16} aria-label={count.label} />}
          {count.text}
          {!Icon && count.label && ` ${count.label}`}
        </Badge>
      )
    })}
  </>
)
