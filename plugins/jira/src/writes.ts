import { Problem, type PluginContext } from '../../../packages/sdk/src'
import { answerOf } from './answers'
import { jiraApi } from './api'
import { COLLECTION, keep } from './cache'
import { transitionsIn } from './issues'
import { addressOf, isKey, keyOf } from './keys'
import { ticketUrl } from './site'
import { stageOf } from './stage'
import type { JiraApi, NewTicket, Settings, TicketChange, Transition, WorkItem } from './types'

type Context = PluginContext<Settings>

const listTransitions = async (api: JiraApi, key: string): Promise<Transition[]> => {
  const answer = await api.transitions(key)
  return transitionsIn(answer)
}

export const transitionTo = (transitions: Transition[], status: string): Transition => {
  const wanted = status.toLowerCase()
  const match = transitions.find(transition => transition.status.toLowerCase() === wanted)
  if (match) return match

  const possible = transitions.map(transition => transition.status).join(', ') || 'none'
  throw new Problem('refused', `It cannot move to "${status}" now. Possible statuses: ${possible}.`)
}

export const statusesOf = async (api: JiraApi, key: string, settings: Settings) => {
  const transitions = await listTransitions(api, key)
  return transitions.map(({ status, category }) => ({ name: status, stage: stageOf({ status, category }, settings) }))
}

export const moveTicket = async (
  context: Context,
  key: string,
  input: { status: string; userAnswer: string },
  api?: JiraApi,
) => {
  if (!input.userAnswer.trim()) {
    throw new Problem('refused', 'A ticket only moves when you agreed to it. No answer of yours was passed on.')
  }
  const tracker = api ?? jiraApi(context)
  const transitions = await listTransitions(tracker, key)
  const { id, status, category } = transitionTo(transitions, input.status)
  await tracker.transition(key, id)

  const stored = await context.core.get<WorkItem>(COLLECTION, key)
  if (stored) await keep(context, { ...stored.value, status, category })
  return { status }
}

export const createTicket = async (context: Context, ticket: NewTicket) => {
  const parent = ticket.parent && (keyOf(ticket.parent) ?? ticket.parent)
  const answer = await jiraApi(context).create({ ...ticket, parent })
  const { key } = answerOf(answer, 'unknown-outcome') as { key?: string }
  if (!key || !isKey(key)) throw new Problem('unknown-outcome', 'Jira did not name the new ticket. Look in Jira.')

  const url = ticketUrl(context.settings.site, key)
  const created = { key, title: ticket.title, status: '', category: '', type: ticket.type, isEpic: false, parent, url }
  await keep(context, created)
  return { address: addressOf(key), url }
}

export const updateTicket = async (context: Context, key: string, change: TicketChange) => {
  if (!change.title && !change.text) throw new Problem('invalid-input', 'Give a new title or a new text.')
  await jiraApi(context).update(key, change)

  const stored = await context.core.get<WorkItem>(COLLECTION, key)
  if (stored && change.title) await keep(context, { ...stored.value, title: change.title })
  return { address: addressOf(key), url: stored?.value.url ?? ticketUrl(context.settings.site, key) }
}
