import { List, ListItem, ProgressBar } from '@fluentui/react-components'
import type { Standing as StandingName } from '@imhalawa/forge-sdk/work/work-item'
import { Standing } from '@imhalawa/forge-web/ui'

export type StandingAmount = { standing: StandingName; amount: number }

export const StandingChart = ({ amounts }: { amounts: StandingAmount[] }) => {
  const most = Math.max(1, ...amounts.map(({ amount }) => amount))
  return (
    <List className="tree-chart">
      {amounts.map(({ standing, amount }) => (
        <ListItem key={standing}>
          <Standing standing={standing} />
          <ProgressBar value={amount} max={most} thickness="large" aria-label={standing} />
          <span>{amount}</span>
        </ListItem>
      ))}
    </List>
  )
}
