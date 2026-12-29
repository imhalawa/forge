import { isFinished } from '@imhalawa/forge-sdk/work/needs'
import { PressButton, ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import { useTasks } from './hooks/use-tasks'
import { ActiveRows } from './molecules/active-rows'

const Active = ({ shell }: ViewProps) => {
  const { tasks, isRead, problem } = useTasks(shell)
  const { left } = shell.usePanes()
  const active = tasks.filter(task => !isFinished(task))

  if (!isRead) return left ? null : <p className="row muted">Reading your work</p>
  if (left && active.length > 0) return null
  return (
    <>
      <ProblemNotice problem={problem} />
      {active.length > 0 && <ActiveRows tasks={active} />}
      {active.length === 0 && (
        <div className="row tree-nothing">
          <span className="muted">No work is going on.</span>
          <PressButton onPress={shell.startWork}>Start new work</PressButton>
        </div>
      )}
    </>
  )
}

export default Active
