import { List, ListItem, ProgressBar } from '@fluentui/react-components'
import type { ViewProps } from '@imhalawa/forge-web/ui'

import { mergedEachWeek } from './domain/merged-weeks'

const Merged = ({ shell }: ViewProps) => {
  const weeks = mergedEachWeek(shell.useEvents(['change-updated']))
  const most = Math.max(1, ...weeks.map(week => week.amount))

  if (weeks.every(week => week.amount === 0)) {
    return <p className="row muted">Forge saw no merge in the last 4 weeks.</p>
  }
  return (
    <List className="github-chart">
      {weeks.map(({ label, amount }) => (
        <ListItem key={label}>
          <span className="muted">{label}</span>
          <ProgressBar value={amount} max={most} thickness="large" aria-label={`Merged in ${label}`} />
          <span>{amount}</span>
        </ListItem>
      ))}
    </List>
  )
}

export default Merged
