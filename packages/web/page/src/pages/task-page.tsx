import { Link, Table, TableBody, TableCell, TableCellLayout, TableRow } from '@fluentui/react-components'
import { OpenRegular } from '@fluentui/react-icons'
import type { CSSProperties } from 'react'
import { titleIn } from '@imhalawa/forge-sdk/work/item-name'
import { needsOfPart } from '@imhalawa/forge-sdk/work/needs'
import type { NodeAction } from '@imhalawa/forge-sdk/work/tree-node'
import { finishedParts, sentence, standingOf, toldBy, type WorkItem } from '@imhalawa/forge-sdk/work/work-item'

import { CountList } from '../atoms/count-list'
import { pluginIcon } from '../atoms/node-icon'
import { StandingIcon } from '../atoms/standing'
import { Words } from '../atoms/words'
import { rowActions } from '../domain/module-views'
import { pluginIconOf, pluginOf } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import type { Press } from '../hooks/use-actions'
import { usePageViews } from '../hooks/use-page-views'
import { ActionButtons } from '../molecules/action-buttons'
import { PartRows } from '../molecules/part-rows'
import { LastKnown, People, RowLabel } from '../molecules/row-parts'

type Doing = { plugins: PluginOverview[]; isBusy: boolean; press: Press }
type Props = Doing & { task: WorkItem; part: WorkItem }
const LEVEL_PIXELS = 24

type Leveled = { item: WorkItem; level: number }

const inOrder = (items: WorkItem[], level = 0): Leveled[] =>
  items.flatMap(item => [{ item, level }, ...inOrder(item.items, level + 1)])

const Provider = ({ address, plugins }: { address: string; plugins: PluginOverview[] }) => {
  const Icon = pluginIcon(pluginIconOf(address, plugins))
  const name = pluginOf(address, plugins)
  return <Icon fontSize={16} aria-label={name} title={name} />
}

const OutsideLink = ({ item, plugins }: { item: WorkItem; plugins: PluginOverview[] }) => {
  if (!item.node.url) return null
  return (
    <Link className="with-icon" href={item.node.url} target="_blank" rel="noreferrer">
      <Provider address={item.address} plugins={plugins} />
      Open in {pluginOf(item.address, plugins)}<OpenRegular fontSize={16} aria-hidden="true" />
    </Link>
  )
}

type DetailProps = Leveled & Doing & { isAsked: boolean; told: string }

type Views = ReturnType<typeof usePageViews>

const buttonsOf = ({ node, address, id }: WorkItem, views: Views): NodeAction[] => {
  const own = node.actions ?? []
  return id === address ? rowActions(own, address, views) : own
}

const isWorthACard = (part: WorkItem, buttons: NodeAction[]): boolean => {
  const { note, url, people, counts } = part.node
  return Boolean(part.items.length || part.isOld || note || url || people?.length || counts?.length || buttons.length)
}

const DetailRow = ({ item, level, isAsked, told, plugins, isBusy, press }: DetailProps) => {
  const { node, address, isOld, isReference } = item
  const views = usePageViews()
  const state = node.state && sentence(node.state)
  const facts = [state === told ? undefined : state, node.note].filter(fact => fact !== undefined && fact !== '')

  return (
    <TableRow style={{ '--level': `${level * LEVEL_PIXELS}px` } as CSSProperties}>
      <TableCell style={{ paddingLeft: 'calc(8px + var(--level))' }}>
        <TableCellLayout media={<StandingIcon standing={standingOf(node)} words={node.state} />}>
          <span className="detail-text">
            <RowLabel text={titleIn(node.label)} url={node.url} />
            <span className="detail-facts muted">
              {facts.map(fact => <span key={fact}><Words text={fact!} /></span>)}
              <CountList counts={node.counts} />
              {isOld && <LastKnown />}
              {isReference && <span>Shown above</span>}
            </span>
            <People people={node.people} />
          </span>
        </TableCellLayout>
      </TableCell>
      <TableCell>
        <ActionButtons actions={isAsked ? [] : buttonsOf(item, views)} address={address} isBusy={isBusy}
          press={press} />
      </TableCell>
      <TableCell>{item.id === address && <Provider address={address} plugins={plugins} />}</TableCell>
    </TableRow>
  )
}

export const TaskPage = ({ task, part, ...doing }: Props) => {
  const views = usePageViews()
  const details = inOrder(part.items.length > 0 ? part.items : [part])
  const hasParts = task.items.length > 0
  const needs = hasParts ? needsOfPart(task, part) : []
  const asked = needs.length === 1 ? needs[0]?.item.id : undefined
  const isActionAsked = task.items.some(item => needsOfPart(task, item).length > 0)
  const unasked = asked === part.id ? [] : buttonsOf(part, views)

  return (
    <main className={hasParts && isWorthACard(part, unasked) ? 'sheet split' : 'sheet'}>
      <section className="island">
        <header className="section first">
          <h1>{titleIn(task.node.label)}</h1>
          {hasParts && <span className="muted">{finishedParts(task)} of {task.items.length} done</span>}
          <span className="push" />
          <OutsideLink item={task} plugins={doing.plugins} />
        </header>
        {hasParts && (
          <div className="grid-body">
            <PartRows task={task} shown={part} isActionAsked={isActionAsked} isBusy={doing.isBusy}
              press={doing.press} />
          </div>
        )}
      </section>
      {isWorthACard(part, unasked) && (
        <section className="island" aria-label={titleIn(part.node.label)}>
          {part.items.length > 0 && part.id !== task.id && part.node.url && (
            <header className="section first">
              <span className="push" />
              <OutsideLink item={part} plugins={doing.plugins} />
            </header>
          )}
          <div className="grid-body">
            <Table className="details-table" aria-label="Details">
              <TableBody>
                {details.map(({ item, level }) => (
                  <DetailRow key={item.id} item={item} level={level} isAsked={item.id === asked} told={toldBy(part)}
                    {...doing} />
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </main>
  )
}
