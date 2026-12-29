import { useEffect } from 'react'
import { Empty, PressButton, ProblemNotice, type ViewProps } from '@imhalawa/forge-web/ui'

import { taskRoute } from './domain/task-route'
import { useTasks } from './hooks/use-tasks'
import { TaskView } from './organisms/task-view'

const Task = ({ shell, address, item }: ViewProps) => {
  const { tasks, isRead, problem } = useTasks(shell)
  const { task, part, moved } = taskRoute(tasks, address, item)
  const unknown = isRead && !task ? address : undefined

  useEffect(() => {
    if (moved) location.replace(moved)
  }, [moved])
  useEffect(() => {
    if (unknown) shell.title(unknown)
  }, [shell, unknown])

  if (task && part && !moved) return <TaskView shell={shell} at={task.address} task={task} part={part} />
  if (unknown) return <shell.Outline key={unknown} address={unknown} />
  return (
    <main className="sheet tree-page">
      <ProblemNotice problem={problem} />
      {!isRead && <Empty title="Reading your work" />}
      {isRead && !moved && !problem && (
        <Empty title="No task yet"><PressButton onPress={shell.startWork}>Start new work</PressButton></Empty>
      )}
    </main>
  )
}

export default Task
