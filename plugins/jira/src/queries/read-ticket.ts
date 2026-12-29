import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { stageOf } from '../domain/stage'
import type { Ticket } from '../domain/ticket'
import { addressOf, keyOf } from '../domain/ticket-key'
import { stage } from '../domain/shapes'
import type { Settings } from '../settings'
import { lookUpTicket } from '../store/tickets'

export const about = 'The title, status, type and parent of one ticket.'
export const output = fields({ key: text, title: text, status: text }, { stage, url: text, parent: text, type: text })
export const forAgents = true

export default async (asked: Asked<Settings>) => {
  const key = keyOf(asked.address)
  const item = key && (await lookUpTicket(asked, key))
  return item ? toDetails(item, asked.settings) : undefined
}

const toDetails = (item: Ticket, settings: Settings) => ({
  key: item.key,
  title: item.title,
  status: item.status,
  stage: stageOf(item, settings),
  url: item.url,
  parent: item.parent && addressOf(item.parent),
  type: item.type || undefined,
})
