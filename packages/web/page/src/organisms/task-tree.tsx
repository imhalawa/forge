import { Tab, TabList } from '@fluentui/react-components'
import { TaskListSquareLtrRegular } from '@fluentui/react-icons'

import { StandingIcon } from '../atoms/standing'
import { titleIn } from '../domain/item-name'
import { taskHash } from '../domain/open-pages'
import { wholeStanding, type WorkItem } from '../domain/work-item'
import { PaneClose } from '../molecules/pane-close'

type Props = { tasks: WorkItem[]; task?: string; onClose?: () => void }

export const TaskTree = ({ tasks, task, onClose }: Props) => {
  const open = (address: string) => {
    const item = tasks.find(one => one.address === address)
    if (item) location.hash = taskHash(item.address, item.id)
  }
  return (
    <section className="tree-panel" aria-label="Tasks">
      <header className="panel-head">
        <h2>Tasks</h2>
        <PaneClose name="the tasks" onClose={onClose} />
      </header>
      {tasks.length === 0 && <p className="muted panel-words">No tasks yet.</p>}
      <TabList vertical size="small" selectedValue={task ?? ''}
        onTabSelect={(_event, { value }) => open(String(value))}>
        {tasks.map(item => (
          <Tab key={item.id} value={item.address} icon={<TaskListSquareLtrRegular />}>
            <span className="listed">
              <span className="wrap">{titleIn(item.node.label)}</span>
              <StandingIcon standing={wholeStanding(item)} />
            </span>
          </Tab>
        ))}
      </TabList>
    </section>
  )
}
