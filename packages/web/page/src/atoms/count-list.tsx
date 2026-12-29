import type { Count } from '../domain/tree-node'
import { iconOf } from './node-icon'

export const CountList = ({ counts = [] }: { counts?: Count[] }) => (
  <>
    {counts.map((count, index) => {
      const Icon = iconOf(count.icon)
      return (
        <span key={index} className="count" title={count.label}>
          {Icon && <Icon fontSize={16} aria-label={count.label} />}
          {count.text}
          {!Icon && count.label && ` ${count.label}`}
        </span>
      )
    })}
  </>
)
