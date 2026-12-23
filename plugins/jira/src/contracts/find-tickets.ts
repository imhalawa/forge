import type { Asked } from '@imhalawa/forge-sdk'

import { fetchTickets, searchTickets } from '../adapters/ticket-reader'
import { addressOf, isKey } from '../domain/ticket-key'
import type { Settings } from '../settings'

export const findTickets = async (asked: Asked<Settings, { keys?: string[]; text?: string }>) => {
  const { keys = [], text } = asked.input
  const wanted = keys.filter(isKey)
  const byKey = wanted.length > 0 ? await fetchTickets(asked, wanted) : []
  const named = byKey.filter(item => wanted.includes(item.key))
  const byText = text ? await searchTickets(asked, text) : []

  const addresses = [...named, ...byText].map(item => addressOf(item.key))
  return { addresses: [...new Set(addresses)] }
}
