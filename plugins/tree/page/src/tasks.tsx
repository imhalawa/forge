import { Tab, TabList } from '@fluentui/react-components'
import { TaskListSquareLtrRegular } from '@fluentui/react-icons'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { taskHash, taskWith, wholeStanding } from '@imhalawa/forge-sdk/work/work-item'
import { type ActiveWork, ProblemNotice, StandingIcon, type ViewProps } from '@imhalawa/forge-web/ui'

import { useTasks } from './hooks/use-tasks'

const Tasks = ({ shell, address }: ViewProps) => {
  const { tasks, problem } = useTasks(shell)
  const [active] = shell.useContext<ActiveWork>('active')
  const found = address === undefined ? undefined : taskWith(tasks, address)?.address
  const current = active && active.address === address ? active.at : found
  return (
    <div className="tree-tasks">
      <ProblemNotice problem={problem} />
      {tasks.length === 0 && <p className="muted panel-words">No tasks yet.</p>}
      <TabList vertical size="small" selectedValue={current ?? ''}
        onTabSelect={(_event, { value }) => { location.hash = taskHash(String(value)) }}>
        {tasks.map(item => (
          <Tab key={item.id} value={item.address} icon={<TaskListSquareLtrRegular />}>
            <span className="tree-listed">
              <span className="wrap">{titleIn(item.node.label)}</span>
              <StandingIcon standing={wholeStanding(item)} />
            </span>
          </Tab>
        ))}
      </TabList>
    </div>
  )
}

export default Tasks
