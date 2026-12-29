import { Table, TableBody } from '@fluentui/react-components'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { needsOfPart } from '@imhalawa/forge-sdk/work/needs'
import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'
import { toldBy, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'
import { Confirm, ProblemNotice, type Shell, useRowActions, useShellActions } from '@imhalawa/forge-web/ui'

import { useTaskHead } from '../hooks/use-task-head'
import { DetailRow, type Leveled } from '../molecules/detail-row'
import { OutsideLink } from '../molecules/outside-link'
import { PartRows } from '../molecules/part-rows'

type Props = { shell: Shell; at: string; task: WorkItem; part: WorkItem }

const inOrder = (items: WorkItem[], level = 0): Leveled[] =>
  items.flatMap(item => [{ item, level }, ...inOrder(item.items, level + 1)])

const isWorthACard = (part: WorkItem, buttons: NodeAction[]): boolean => {
  const { note, url, people, counts } = part.node
  return Boolean(part.items.length || part.isOld || note || url || people?.length || counts?.length || buttons.length)
}

export const TaskView = ({ shell, task, part }: Props) => {
  useTaskHead(shell, task, part)
  const { press, isBusy, failure, question, close } = useShellActions()
  const { withOpeners } = useRowActions()
  const details = inOrder(part.items.length > 0 ? part.items : [part])
  const hasParts = task.items.length > 0
  const needs = hasParts ? needsOfPart(task, part) : []
  const asked = needs.length === 1 ? needs[0]?.item.id : undefined
  const isActionAsked = task.items.some(item => needsOfPart(task, item).length > 0)
  const own = part.node.actions ?? []
  const buttons = part.id === part.address ? withOpeners(own, part.address) : own
  const isCarded = isWorthACard(part, asked === part.id ? [] : buttons)

  return (
    <main className={hasParts && isCarded ? 'sheet tree-page tree-split' : 'sheet tree-page'}>
      <ProblemNotice problem={failure} />
      {hasParts && (
        <section className="island" aria-label="Parts of this task">
          <div className="grid-body">
            <PartRows task={task} shown={part} isActionAsked={isActionAsked} isBusy={isBusy} press={press} />
          </div>
        </section>
      )}
      {isCarded && (
        <section className="island" aria-label={titleIn(part.node.label)}>
          {part.items.length > 0 && part.id !== task.id && part.node.url && (
            <header className="section first">
              <span className="push" />
              <OutsideLink item={part} />
            </header>
          )}
          <div className="grid-body">
            <Table className="tree-details" aria-label="Details">
              <TableBody>
                {details.map(({ item, level }) => (
                  <DetailRow key={item.id} item={item} level={level} isAsked={item.id === asked} told={toldBy(part)}
                    isBusy={isBusy} press={press} />
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
      <Confirm question={question} onClose={close} />
    </main>
  )
}
