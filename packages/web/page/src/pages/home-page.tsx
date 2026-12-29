import { Link } from '@fluentui/react-components'
import { Empty } from '../atoms/empty'
import { PressButton } from '../atoms/press-button'
import { Standing, StandingIcon } from '../atoms/standing'
import type { AddedNeed } from '../domain/added-needs'
import type { Week } from '../domain/history'
import { titleIn } from '../domain/item-name'
import { isFinished, waitingOn } from '../domain/needs'
import { taskHash } from '../domain/open-pages'
import type { Session } from '../domain/session'
import { type Standing as StandingName, finishedParts, toldBy, wholeStanding, type WorkItem } from '../domain/work-item'
import type { Press } from '../hooks/use-actions'
import { ActionButtons } from '../molecules/action-buttons'
import { StandingChart, WeekChart } from '../molecules/bar-charts'

type Props = {
  tasks: WorkItem[]
  isRead: boolean
  isTreeOpen: boolean
  hasView: boolean
  sessions: Session[]
  addedNeeds: AddedNeed[]
  weeks: Week[]
  isBusy: boolean
  press: Press
  onChat: (address: string) => void
  onStart: () => void
}

const STANDINGS: StandingName[] = ['failed', 'working', 'waiting']

const ActiveRow = ({ task }: { task: WorkItem }) => (
  <div className="row active-grid">
    <Link href={taskHash(task.address)}>{titleIn(task.node.label)}</Link>
    <Standing standing={wholeStanding(task)} reason={toldBy(task)} />
    <span className="muted">{finishedParts(task)} of {task.items.length}</span>
  </div>
)

export const HomePage = (props: Props) => {
  const { tasks, isRead, isTreeOpen, hasView, sessions, weeks, isBusy, press, onChat, onStart, addedNeeds } = props
  const { needs, asking, amount: own } = waitingOn(tasks, sessions)
  const amount = own + addedNeeds.length
  const active = tasks.filter(task => !isFinished(task))
  const parts = active.flatMap(task => task.items)
  const amounts = STANDINGS.map(standing => ({
    standing,
    amount: parts.filter(part => wholeStanding(part) === standing).length,
  }))
  const hasMerged = weeks.some(week => week.amount > 0)
  const isWorkListed = !isTreeOpen || active.length === 0

  if (!isRead && hasView) return <Empty title="Reading your work" />

  return (
    <main className="sheet">
      <section className="island">
      <header className="section first"><h1>Needs you</h1><span className="muted">{amount}</span></header>
      <div className="grid-body">
        {asking.map(({ address, node }) => (
          <div key={address} className="row needs-grid">
            <StandingIcon standing="needsYou" />
            <span className="two-lines">
              <span>Answer “{node.label}”</span><span className="muted">{node.note ?? 'The agent waits for you'}</span>
            </span>
            <PressButton onPress={() => onChat(address)}>Answer</PressButton>
          </div>
        ))}
        {needs.map(({ task, part, item, title, why }, index) => (
          <div key={item.id} className="row needs-grid">
            <StandingIcon standing="needsYou" />
            <span className="two-lines">
              <Link href={taskHash(task.address, part.id)}>{title}</Link><span className="muted">{why}</span>
            </span>
            <ActionButtons actions={item.node.actions} address={item.address} isBusy={isBusy} press={press}
              isMain={index === 0} />
          </div>
        ))}
        {addedNeeds.map(({ address, title, why, actions }, index) => (
          <div key={address} className="row needs-grid">
            <StandingIcon standing="needsYou" />
            <span className="two-lines">
              <Link href={`#/open/${encodeURIComponent(address)}`}>{title}</Link><span className="muted">{why}</span>
            </span>
            <ActionButtons actions={actions} address={address} isBusy={isBusy} press={press}
              isMain={index === 0 && needs.length === 0} />
          </div>
        ))}
        {amount === 0 && <p className="row muted">Nothing waits for you.</p>}
      </div>

      </section>

      {isWorkListed && (
        <section className="island">
        <header className="section first"><h2>Active work</h2></header>
        <div className="grid-body">
          {active.length > 0 && (
            <div className="row active-grid row-head">
              <span>Task</span><span>Status</span><span>Done</span>
            </div>
          )}
          {active.map(task => <ActiveRow key={task.id} task={task} />)}
          {active.length === 0 && (
            <div className="row nothing-active">
              <span className="muted">
                {hasView ? 'No work is going on.' : 'No plugin shows your work. Switch on Tree on the Plugins page.'}
              </span>
              <PressButton onPress={onStart}>Start new work</PressButton>
            </div>
          )}
        </div>

        </section>
      )}

      <div className="two-columns">
        {!isTreeOpen && (
          <section className="island">
            <h2>Parts of the active work</h2>
            {parts.length > 0 ? <StandingChart amounts={amounts} /> : <p className="muted">No parts yet.</p>}
          </section>
        )}
        <section className="island">
          <h2>Pull requests merged each week</h2>
          {hasMerged ? <WeekChart weeks={weeks} /> : <p className="muted">Forge saw no merge in the last 4 weeks.</p>}
        </section>
      </div>
    </main>
  )
}
