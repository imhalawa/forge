import type { Asked } from '@imhalawa/forge-sdk'
import { fields, text } from '@imhalawa/forge-sdk/shapes'

import { type Stage, stageOf } from '../domain/stage'
import type { Ticket } from '../domain/ticket'
import { keyOf } from '../domain/ticket-key'
import type { Settings } from '../settings'
import { lookUpTicket } from '../store/tickets'

export const about = 'How a ticket looks in the tree.'
export const output = fields({ label: text }, { state: text, icon: text, tone: text, url: text })

const TONES: Record<Stage, string> = { todo: 'neutral', doing: 'active', done: 'good' }
const ICONS: Record<Stage, string> = { todo: 'pending', doing: 'progress', done: 'done' }

export default async (asked: Asked<Settings>) => {
  const key = keyOf(asked.address)
  const item = key && (await lookUpTicket(asked, key))
  return item ? toNode(item, asked.settings) : undefined
}

const toNode = (item: Ticket, settings: Settings) => {
  const stage = stageOf(item, settings)
  return {
    label: `${item.key} ${item.title}`,
    state: item.status || undefined,
    icon: stage && ICONS[stage],
    tone: stage && TONES[stage],
    url: item.url,
  }
}
