import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text } from '@imhalawa/forge-sdk/shapes'

import { jiraApi, type JiraApi, listTransitions } from '../adapters/jira'
import { stageOf } from '../domain/stage'
import { requiredKey } from '../domain/ticket-key'
import { stage } from '../domain/shapes'
import type { Settings } from '../settings'

export const about = 'The statuses a ticket can move to.'
export const output = fields({ statuses: list(fields({ name: text }, { stage })) })
export const timeoutSeconds = 30

export default async (asked: Asked<Settings>) => {
  const key = requiredKey(asked.address)
  const statuses = await statusesOf(jiraApi(asked.settings), key, asked.settings)
  return { statuses }
}

const statusesOf = async (api: JiraApi, key: string, settings: Settings) => {
  const transitions = await listTransitions(api, key)
  return transitions.map(({ status, category }) => ({ name: status, stage: stageOf({ status, category }, settings) }))
}
