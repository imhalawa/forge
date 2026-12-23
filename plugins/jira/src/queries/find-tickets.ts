import type { Asked } from '@imhalawa/forge-sdk'
import { fields, list, text, type ValueOf } from '@imhalawa/forge-sdk/shapes'

import { fetchTickets, searchTickets } from '../adapters/ticket-reader'
import { addressOf, isKey } from '../domain/ticket-key'
import type { Settings } from '../settings'

export const about = 'Finds tickets by key or by text.'
export const input = fields({}, { keys: list(text), text })
export const output = fields({ addresses: list(text) })
export const timeoutSeconds = 30
export const forAgents = true

type Input = ValueOf<typeof input>

export default async (asked: Asked<Settings, Input>) => {
  const { keys = [], text } = asked.input
  const wanted = keys.filter(isKey)
  const byKey = wanted.length > 0 ? await fetchTickets(asked, wanted) : []
  const named = byKey.filter(item => wanted.includes(item.key))
  const byText = text ? await searchTickets(asked, text) : []

  const addresses = [...named, ...byText].map(item => addressOf(item.key))
  return { addresses: [...new Set(addresses)] }
}
