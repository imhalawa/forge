import type { Asked } from '@imhalawa/forge-sdk'

import { jiraApi, type JiraApi, listTransitions } from '../adapters/jira-connection'
import { stageOf } from '../domain/stage'
import { requiredKey } from '../domain/ticket-key'
import type { Settings } from '../settings'

export const listTicketStatuses = async (asked: Asked<Settings>) => {
  const key = requiredKey(asked.address)
  const statuses = await statusesOf(jiraApi(asked), key, asked.settings)
  return { statuses }
}

const statusesOf = async (api: JiraApi, key: string, settings: Settings) => {
  const transitions = await listTransitions(api, key)
  return transitions.map(({ status, category }) => ({ name: status, stage: stageOf({ status, category }, settings) }))
}
