import { Link, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { finishedParts, taskHash, toldBy, wholeStanding, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'
import { Standing } from '@imhalawa/forge-web/ui'

export const ActiveRows = ({ tasks }: { tasks: WorkItem[] }) => (
  <Table className="tree-active" aria-label="Active work">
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
