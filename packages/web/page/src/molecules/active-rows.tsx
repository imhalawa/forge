import { Link, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components'

import { Standing } from '../atoms/standing'
import { titleIn } from '../domain/item-name'
import { taskHash } from '../domain/open-pages'
import { finishedParts, toldBy, wholeStanding, type WorkItem } from '../domain/work-item'

export const ActiveRows = ({ tasks }: { tasks: WorkItem[] }) => (
  <Table className="active-table" aria-label="Active work">
    <TableHeader>
      <TableRow>
        <TableHeaderCell>Task</TableHeaderCell>
        <TableHeaderCell>Status</TableHeaderCell>
        <TableHeaderCell>Done</TableHeaderCell>
      </TableRow>
    </TableHeader>
    <TableBody>
      {tasks.map(task => (
        <TableRow key={task.id}>
          <TableCell><Link href={taskHash(task.address)}>{titleIn(task.node.label)}</Link></TableCell>
          <TableCell><Standing standing={wholeStanding(task)} reason={toldBy(task)} /></TableCell>
          <TableCell><span className="muted">{finishedParts(task)} of {task.items.length}</span></TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)
