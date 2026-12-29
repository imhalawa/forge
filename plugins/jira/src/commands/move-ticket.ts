import { type Asked, Problem } from '@imhalawa/forge-sdk'
import { fields, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { type JiraApi, jiraApi, listTransitions } from '../adapters/jira'
import type { Ticket, Transition } from '../domain/ticket'
import { requiredKey } from '../domain/ticket-key'
import type { Context, Settings } from '../settings'
import { keepTicket, TICKETS } from '../store/tickets'

export const about = 'Changes a ticket\'s status. userAnswer is the user\'s reply that approves it.'
export const input = fields({ status: text, userAnswer: text })
export const output = fields({ status: text })

type Input = ValueOf<typeof input>

export default (asked: Asked<Settings, Input>) =>
  moveInJira(asked, requiredKey(asked.address), asked.input)

export const moveInJira = async (
  context: Context,
  key: string,
  input: { status: string; userAnswer: string },
  api?: JiraApi,
) => {
  if (!input.userAnswer.trim()) {
    throw new Problem('refused', 'The ticket was not moved because your approval is missing. Approve the status '
      + 'change and try again.')
  }
  const tracker = api ?? jiraApi(context.settings)
  const transitions = await listTransitions(tracker, key)
  const { id, status, category } = transitionTo(transitions, input.status)
  await tracker.transition(key, id)

  const stored = await context.core.get<Ticket>(TICKETS, key)
  if (stored) await keepTicket(context, { ...stored.value, status, category })
  return { status }
}

const transitionTo = (transitions: Transition[], status: string): Transition => {
  const wanted = status.toLowerCase()
  const match = transitions.find(transition => transition.status.toLowerCase() === wanted)
  if (match) return match

  const possible = transitions.map(transition => transition.status).join(', ') || 'none'
  throw new Problem('refused', `The ticket cannot move to "${status}" from its current status. Available: ${possible}.`)
}
