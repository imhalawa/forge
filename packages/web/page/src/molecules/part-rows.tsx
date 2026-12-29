import { Link, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@fluentui/react-components'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { needsOfPart } from '@imhalawa/forge-sdk/work/needs'
import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'
import { taskHash, toldBy, wholeStanding, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

import { Standing } from '../atoms/standing'
import { openers, rowActions } from '../domain/module-views'
import type { Press } from '../hooks/use-actions'
import { usePageViews } from '../hooks/use-page-views'
import { ActionButtons } from './action-buttons'

type Doing = { isBusy: boolean; press: Press }
type Props = Doing & { task: WorkItem; shown: WorkItem; isActionAsked: boolean }

const withParts = (item: WorkItem): WorkItem[] => [item, ...item.items.flatMap(withParts)]

const pagesOf = (part: WorkItem, views: ReturnType<typeof usePageViews>): NodeAction[] =>
  withParts(part).flatMap(item => item.node.actions ?? [])
    .filter(action => 'open' in action && openers(views, action.open).length > 0)

type RowProps = Doing & { task: WorkItem; part: WorkItem; isShown: boolean }

const PartRow = ({ task, part, isShown, isBusy, press }: RowProps) => {
  const needs = needsOfPart(task, part)
  const [only, ...others] = needs
  const views = usePageViews()
  return (
    <TableRow aria-current={isShown} appearance={isShown ? 'neutral' : 'none'}>
      <TableCell><Link href={taskHash(task.address, part.id)}>{titleIn(part.node.label)}</Link></TableCell>
      <TableCell><Standing standing={wholeStanding(part)} reason={toldBy(part)} /></TableCell>
      <TableCell>
        {only && !others.length
          ? <ActionButtons actions={only.item.node.actions} address={only.item.address} isMain={isShown}
              isBusy={isBusy} press={press} />
          : others.length > 0 && <span>{needs.length} things, see below</span>}
        {!only && <ActionButtons actions={rowActions(pagesOf(part, views), part.address, views)} address={part.address}
          isBusy={isBusy} press={press} />}
      </TableCell>
    </TableRow>
  )
}

export const PartRows = ({ task, shown, isActionAsked, ...doing }: Props) => (
  <Table className="parts-table" aria-label="Parts">
    <TableHeader>
      <TableRow>
        <TableHeaderCell>Part</TableHeaderCell>
        <TableHeaderCell>Status</TableHeaderCell>
        <TableHeaderCell>{isActionAsked && 'Your action'}</TableHeaderCell>
      </TableRow>
    </TableHeader>
    <TableBody>
      {task.items.map(item => (
        <PartRow key={item.id} task={task} part={item} isShown={item.id === shown.id} {...doing} />
      ))}
    </TableBody>
  </Table>
)
