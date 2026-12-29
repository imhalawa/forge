import { isFinished, waitingOn } from '@imhalawa/forge-sdk/work/needs'
import type { Session } from '@imhalawa/forge-sdk/work/session'
import {
  taskHash, type Standing as StandingName, wholeStanding, type WorkItem,
} from '@imhalawa/forge-sdk/work/work-item'

import { Empty } from '../atoms/empty'
import { PressButton } from '../atoms/press-button'
import type { AddedNeed } from '../domain/added-needs'
import type { Week } from '../domain/history'
import type { Press } from '../hooks/use-actions'
import { ActionButtons } from '../molecules/action-buttons'
import { ActiveRows } from '../molecules/active-rows'
import { StandingChart, WeekChart } from '../molecules/bar-charts'
import { type NeedRow, NeedsRows } from '../molecules/needs-rows'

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

export const HomePage = (props: Props) => {
  const { tasks, isRead, isTreeOpen, hasView, sessions, weeks, isBusy, press, onChat, onStart, addedNeeds } = props
  const { needs, asking, amount: own } = waitingOn(tasks, sessions)
  const amount = own + addedNeeds.length
  const active = tasks.filter(task => !isFinished(task))
  const parts = active.flatMap(task => task.items)
  const amounts = STANDINGS.map(standing => ({
    standing,
    amount: parts.filter(part => wholeStanding(part) === standing).length,
  })).filter(({ amount }) => amount > 0)
  const hasMerged = weeks.some(week => week.amount > 0)
  const isWorkListed = !isTreeOpen || active.length === 0

  const rows: NeedRow[] = [
    ...asking.map(({ address, node }) => ({
      key: address,
      title: `Answer “${node.label}”`,
      why: node.note ?? 'The agent waits for you',
      action: <PressButton onPress={() => onChat(address)}>Answer</PressButton>,
    })),
    ...needs.map(({ task, part, item, title, why }, index) => ({
      key: item.id,
      title,
      why,
      href: taskHash(task.address, part.id),
      action: <ActionButtons actions={item.node.actions} address={item.address} isBusy={isBusy} press={press}
        isMain={index === 0} />,
    })),
    ...addedNeeds.map(({ address, title, why, actions }, index) => ({
      key: address,
      title,
      why,
      href: `#/open/${encodeURIComponent(address)}`,
      action: <ActionButtons actions={actions} address={address} isBusy={isBusy} press={press}
        isMain={index === 0 && needs.length === 0} />,
    })),
  ]

  if (!isRead && hasView) return <Empty title="Reading your work" />

  return (
    <main className="sheet">
      <section className="island">
      <header className="section first"><h1>Needs you</h1><span className="muted">{amount}</span></header>
      <div className="grid-body">
        <NeedsRows rows={rows} />
        {amount === 0 && <p className="row muted">Nothing waits for you.</p>}
      </div>

      </section>

      {isWorkListed && (
        <section className="island">
        <header className="section first"><h2>Active work</h2></header>
        <div className="grid-body">
          {active.length > 0 && <ActiveRows tasks={active} />}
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
