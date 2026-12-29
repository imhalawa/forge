import { List, ListItem, ProgressBar } from '@fluentui/react-components'
import type { Standing as StandingName } from '@imhalawa/forge-sdk/work/work-item'

import type { Week } from '../domain/history'
import { Standing } from '../atoms/standing'

const Bar = ({ amount, most, label }: { amount: number; most: number; label: string }) => (
  <ProgressBar className="bar-track" value={amount} max={most} thickness="large" aria-label={label} />
)

export const WeekChart = ({ weeks }: { weeks: Week[] }) => {
  const most = Math.max(1, ...weeks.map(week => week.amount))
  return (
    <List className="bar-chart">
      {weeks.map(({ label, amount }) => (
        <ListItem key={label}>
          <span className="muted">{label}</span>
          <Bar amount={amount} most={most} label={`Merged in ${label}`} />
          <span>{amount}</span>
        </ListItem>
      ))}
    </List>
  )
}

export type StandingAmount = { standing: StandingName; amount: number }

export const StandingChart = ({ amounts }: { amounts: StandingAmount[] }) => {
  const most = Math.max(1, ...amounts.map(({ amount }) => amount))
  return (
    <List className="bar-chart">
      {amounts.map(({ standing, amount }) => (
        <ListItem key={standing}>
          <Standing standing={standing} />
          <Bar amount={amount} most={most} label={standing} />
          <span>{amount}</span>
        </ListItem>
      ))}
    </List>
  )
}
