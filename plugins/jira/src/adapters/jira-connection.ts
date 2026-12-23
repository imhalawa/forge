import { type PluginContext, Problem } from '@imhalawa/forge-sdk'

import type { NewTicket, TicketChange, Transition } from '../domain/ticket'
import type { Settings } from '../settings'
import { agentApi } from './jira-by-agent'
import { tokenApi } from './jira-by-token'
import { transitionsIn } from './jira-issues'

export type JiraApi = {
  search: (jql: string) => Promise<unknown>
  transitions: (key: string) => Promise<unknown>
  transition: (key: string, transitionId: string) => Promise<unknown>
  create: (ticket: NewTicket) => Promise<unknown>
  update: (key: string, change: TicketChange) => Promise<unknown>
}

const READ_ONLY = 'Jira is read from the old Forge store, which cannot change tickets.'
const HOW_TO_CHANGE = 'Set the Jira setting "source" to "agent" or "token".'

export const listTransitions = async (api: JiraApi, key: string): Promise<Transition[]> => {
  const answer = await api.transitions(key)
  return transitionsIn(answer)
}

export const jiraApi = ({ core, settings }: PluginContext<Settings>): JiraApi => {
  if (settings.source === 'token') return tokenApi(settings)
  if (settings.source === 'agent') return agentApi(core, settings)
  throw new Problem('refused', READ_ONLY, { fix: HOW_TO_CHANGE })
}
