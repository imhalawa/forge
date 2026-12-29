import { Link } from '@fluentui/react-components'
import { OpenRegular } from '@fluentui/react-icons'

import { CountList } from '../atoms/count-list'
import { pluginIcon } from '../atoms/node-icon'
import { Standing, StandingIcon } from '../atoms/standing'
import { Words } from '../atoms/words'
import { titleIn } from '../domain/item-name'
import { rowActions } from '../domain/module-views'
import { needsOfPart } from '../domain/needs'
import { taskHash } from '../domain/open-pages'
import { pluginIconOf, pluginOf, reviewActionOf, reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import type { NodeAction } from '../domain/tree-node'
import { finishedParts, sentence, standingOf, toldBy, wholeStanding, type WorkItem } from '../domain/work-item'
import type { Press } from '../hooks/use-actions'
import { usePageViews } from '../hooks/use-page-views'
import { ActionButtons } from '../molecules/action-buttons'
import { LastKnown, People, RowLabel } from '../molecules/row-parts'

type Doing = { plugins: PluginOverview[]; isBusy: boolean; press: Press }
type Props = Doing & { task: WorkItem; part: WorkItem }
type PartProps = Omit<Doing, 'plugins'> & { task: WorkItem; part: WorkItem; isShown: boolean }

const LEVEL_PIXELS = 24

type Leveled = { item: WorkItem; level: number }

const inOrder = (items: WorkItem[], level = 0): Leveled[] =>
  items.flatMap(item => [{ item, level }, ...inOrder(item.items, level + 1)])

const reviewsOf = (part: WorkItem): NodeAction[] => {
  const actions = inOrder([part]).flatMap(({ item }) => item.node.actions ?? [])
  return actions.filter(action => action.icon === 'review')
}

const PartRow = ({ task, part, isShown, isBusy, press }: PartProps) => {
  const needs = needsOfPart(task, part)
  const [only, ...others] = needs
  const views = usePageViews()
  return (
    <div className="row parts-grid" aria-current={isShown}>
      <Link href={taskHash(task.address, part.id)}>{titleIn(part.node.label)}</Link>
      <Standing standing={wholeStanding(part)} reason={toldBy(part)} />
      {only && !others.length
        ? <ActionButtons actions={only.item.node.actions} address={only.item.address} isMain={isShown}
            isBusy={isBusy} press={press} />
        : others.length > 0 && <span>{needs.length} things, see below</span>}
      {!only && <ActionButtons actions={rowActions(reviewsOf(part), part.address, views)} address={part.address}
        isBusy={isBusy} press={press} />}
    </div>
  )
}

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

const buttonsOf = ({ node, address, id }: WorkItem, plugins: PluginOverview[]): NodeAction[] => {
  const review = id === address ? reviewActionOf(node, address, reviewerIn(plugins)) : undefined
  return [...(review ? [review] : []), ...(node.actions ?? [])]
}

const isWorthACard = (part: WorkItem, buttons: NodeAction[]): boolean => {
  const { note, url, people, counts } = part.node
  return Boolean(part.items.length || part.isOld || note || url || people?.length || counts?.length || buttons.length)
}

const DetailRow = ({ item, level, isAsked, told, plugins, isBusy, press }: DetailProps) => {
  const { node, address, isOld, isReference } = item
  const state = node.state && sentence(node.state)
  const facts = [state === told ? undefined : state, node.note].filter(fact => fact !== undefined && fact !== '')

  return (
    <div className="row details-grid" style={{ paddingLeft: 16 + level * LEVEL_PIXELS }}>
      <StandingIcon standing={standingOf(node)} words={node.state} />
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
      <ActionButtons actions={isAsked ? [] : buttonsOf(item, plugins)} address={address} isBusy={isBusy}
        press={press} />
      <span className="muted">{item.id === address && <Provider address={address} plugins={plugins} />}</span>
    </div>
  )
}

export const TaskPage = ({ task, part, ...doing }: Props) => {
  const details = inOrder(part.items.length > 0 ? part.items : [part])
  const hasParts = task.items.length > 0
  const needs = hasParts ? needsOfPart(task, part) : []
  const asked = needs.length === 1 ? needs[0]?.item.id : undefined
  const isActionAsked = task.items.some(item => needsOfPart(task, item).length > 0)
  const unasked = asked === part.id ? [] : buttonsOf(part, doing.plugins)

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
            <div className="row parts-grid row-head">
              <span>Part</span><span>Status</span><span>{isActionAsked && 'Your action'}</span>
            </div>
            {task.items.map(item => (
              <PartRow key={item.id} task={task} part={item} isShown={item.id === part.id} isBusy={doing.isBusy}
                press={doing.press} />
            ))}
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
            {details.map(({ item, level }) => (
              <DetailRow key={item.id} item={item} level={level} isAsked={item.id === asked} told={toldBy(part)}
                {...doing} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
