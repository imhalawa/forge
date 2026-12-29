import { isFinished } from '@imhalawa/forge-sdk/work/needs'
import { type Standing, wholeStanding } from '@imhalawa/forge-sdk/work/work-item'
import { ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import { useTasks } from './hooks/use-tasks'
import { StandingChart } from './molecules/standing-chart'

const STANDINGS: Standing[] = ['failed', 'working', 'waiting']

const Parts = ({ shell }: ViewProps) => {
  const { tasks, isRead, problem } = useTasks(shell)
  const { left } = shell.usePanes()

  if (left || !isRead) return null
  const parts = tasks.filter(task => !isFinished(task)).flatMap(task => task.items)
  const amounts = STANDINGS.map(standing => ({
    standing,
    amount: parts.filter(part => wholeStanding(part) === standing).length,
  })).filter(({ amount }) => amount > 0)

  if (parts.length > 0 && amounts.length === 0 && !problem) return null
  return (
    <>
      <ProblemNotice problem={problem} />
      {parts.length > 0 ? <StandingChart amounts={amounts} /> : <p className="row muted">No parts yet.</p>}
    </>
  )
}

export default Parts
