import { HistoryRegular, OpenRegular } from '@fluentui/react-icons'

import { CountList } from '../atoms/count-list'
import { PersonChip } from '../atoms/person-chip'
import { Standing, StandingIcon } from '../atoms/standing'
import { Words } from '../atoms/words'
import { nameIn, plainLabel, titleIn } from '../domain/item-name'
import { needsOfPart } from '../domain/needs'
import { taskHash } from '../domain/open-pages'
import { pluginOf, reviewActionOf, reviewerIn } from '../domain/plugin-needs'
import type { PluginOverview } from '../domain/plugin'
import { finishedParts, sentence, standingOf, toldBy, wholeStanding, type WorkItem } from '../domain/work-item'
import type { Press } from '../hooks/use-actions'
import { ActionButtons } from '../molecules/action-buttons'

type Doing = { plugins: PluginOverview[]; isBusy: boolean; press: Press }
type Props = Doing & { task: WorkItem; part: WorkItem }
type PartProps = Omit<Doing, 'plugins'> & { task: WorkItem; part: WorkItem; isShown: boolean }

const LEVEL_PIXELS = 24

type Leveled = { item: WorkItem; level: number }

const inOrder = (items: WorkItem[], level = 0): Leveled[] =>
  items.flatMap(item => [{ item, level }, ...inOrder(item.items, level + 1)])

const PartRow = ({ task, part, isShown, isBusy, press }: PartProps) => {
  const needs = needsOfPart(task, part)
  const [only, ...others] = needs
  return (
    <div className="row parts-grid" aria-current={isShown}>
      <a href={taskHash(task.address, part.id)}>{titleIn(part.node.label)}</a>
      <Standing standing={wholeStanding(part)} words={toldBy(part)} />
      {only && !others.length
        ? <ActionButtons actions={only.item.node.actions} address={only.item.address} isMain={isShown}
            isBusy={isBusy} press={press} />
        : <span>{others.length > 0 && `${needs.length} things, see below`}</span>}
    </div>
  )
}

const OutsideLink = ({ item, plugins }: { item: WorkItem; plugins: PluginOverview[] }) => {
  if (!item.node.url) return null
  return (
    <a className="with-icon" href={item.node.url} target="_blank" rel="noreferrer">
      Open in {pluginOf(item.address, plugins)}<OpenRegular fontSize={16} aria-hidden="true" />
    </a>
  )
}

type DetailProps = Leveled & Doing & { isAsked: boolean; heading?: string }

const DetailRow = ({ item, level, isAsked, heading, plugins, isBusy, press }: DetailProps) => {
  const { node, address, isOld, isReference } = item
  const isWholeThing = item.id === address
  const review = isWholeThing ? reviewActionOf(node, address, reviewerIn(plugins)) : undefined
  const actions = [...(review ? [review] : []), ...(node.actions ?? [])]
  const state = node.state === heading ? undefined : node.state && sentence(node.state)
  const facts = [state, node.note].filter(fact => fact !== undefined && fact !== '')

  return (
    <div className="row details-grid" style={{ paddingLeft: 16 + level * LEVEL_PIXELS }}>
      <StandingIcon standing={standingOf(node)} words={node.state} />
      <span className="detail-text">
        <span>
          {node.url
            ? <a href={node.url} target="_blank" rel="noreferrer">{plainLabel(node.label)}</a>
            : <Words text={plainLabel(node.label)} />}
        </span>
        <span className="detail-facts muted">
          {facts.map(fact => <span key={fact}><Words text={fact!} /></span>)}
          <CountList counts={node.counts} />
          {isOld && <span className="with-icon"><HistoryRegular fontSize={16} aria-hidden="true" />Last known</span>}
          {isReference && <span>Shown above</span>}
        </span>
        {node.people && node.people.length > 0 && (
          <span className="people">{node.people.map(person => <PersonChip key={person.name} {...person} />)}</span>
        )}
      </span>
      <ActionButtons actions={isAsked ? [] : actions} address={address} isBusy={isBusy} press={press} />
      <span className="muted">{isWholeThing && pluginOf(address, plugins)}</span>
    </div>
  )
}

export const TaskPage = ({ task, part, ...doing }: Props) => {
  const { code, title } = nameIn(task.node.label)
  const details = inOrder(part.items.length > 0 ? part.items : [part])
  const hasParts = task.items.length > 0
  const needs = hasParts ? needsOfPart(task, part) : []
  const asked = needs.length === 1 ? needs[0]?.item.id : undefined
  const isActionAsked = task.items.some(item => needsOfPart(task, item).length > 0)

  return (
    <main className="sheet">
      <section className="island">
      <header className="section first">
        <h1>{title}</h1>
        {code && <span className="code-text muted">{code}</span>}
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
      <section className="island">
      <header className="section first">
        <h2>{titleIn(part.node.label)}</h2>
        {part.node.state && <span className="muted">{sentence(part.node.state)}</span>}
        <span className="push" />
        {part.items.length > 0 && part.id !== task.id && <OutsideLink item={part} plugins={doing.plugins} />}
      </header>
      <div className="grid-body">
        {details.map(({ item, level }) => (
          <DetailRow key={item.id} item={item} level={level} isAsked={item.id === asked}
            heading={part.node.state} {...doing} />
        ))}
      </div>
      </section>
    </main>
  )
}
