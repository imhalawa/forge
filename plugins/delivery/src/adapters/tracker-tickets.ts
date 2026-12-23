import type { Core } from '@imhalawa/forge-sdk'

import { ticketAddress } from '../domain/addresses'
import { partsOf } from '../domain/part'
import type { RunRecord } from '../domain/run'
import type { Settings } from '../settings'

type Ticket = {
  title: string
  status: string
}

export const withTrackerTickets = async (core: Core, record: RunRecord, settings: Settings): Promise<RunRecord> => {
  const { plan } = record
  const built = new Set(partsOf(record).map(part => part.subTask))
  const tasks = plan?.tasks ?? []
  const doneByHand = tasks.filter(task => !built.has(task.key))
  if (!plan || doneByHand.length === 0) return record

  const addresses = doneByHand.map(task => ticketAddress(settings, task.key))
  const answers = await core.requestMany<Ticket>('read-ticket', addresses).catch(() => [])
  const tickets = new Map(answers.map(answered => [answered.address, answered.value]))

  const current = tasks.map(task => {
    const ticket = tickets.get(ticketAddress(settings, task.key))
    return ticket ? { ...task, title: ticket.title, status: ticket.status } : task
  })
  return { ...record, plan: { ...plan, tasks: current } }
}
