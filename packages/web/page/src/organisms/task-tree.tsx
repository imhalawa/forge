import { TaskListSquareLtrRegular } from '@fluentui/react-icons'

import { StandingIcon } from '../atoms/standing'
import { titleIn } from '../domain/item-name'
import { taskHash } from '../domain/open-pages'
import { wholeStanding, type WorkItem } from '../domain/work-item'
import { PaneClose } from '../molecules/pane-close'

type Props = { tasks: WorkItem[]; task?: string; onClose?: () => void }

export const TaskTree = ({ tasks, task, onClose }: Props) => (
  <section className="tree-panel" aria-label="Tasks">
    <header className="panel-head">
      <h2>Tasks</h2>
      <PaneClose name="the tasks" onClose={onClose} />
    </header>
    {tasks.length === 0 && <p className="muted panel-words">No tasks yet.</p>}
    <ul>
      {tasks.map(item => (
        <li key={item.id} className="tree-row" aria-current={item.address === task}>
          <button type="button" className="tree-name"
            onClick={() => { location.hash = taskHash(item.address, item.id) }}>
            <TaskListSquareLtrRegular className="muted" fontSize={16} aria-hidden="true" />
            <span className="wrap">{titleIn(item.node.label)}</span>
          </button>
          <StandingIcon standing={wholeStanding(item)} />
        </li>
      ))}
    </ul>
  </section>
)
