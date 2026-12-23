import { Problem, type Asked } from '../../../packages/sdk/src'
import { jiraApi } from './api'
import { lookUp } from './cache'
import { addressOf, isKey, keyOf } from './keys'
import { readTickets, searchText } from './tickets'
import type { NewTicket, Settings, TicketChange } from './types'
import { toDetails, toNode } from './views'
import { createTicket, moveTicket, statusesOf, updateTicket } from './writes'

const requiredKey = (address: string): string => {
  const key = keyOf(address)
  if (key) return key
  throw new Problem('invalid-input', `"${address}" is not a Jira ticket such as jira:ACME-1.`)
}

export const treeNode = async (asked: Asked<Settings>) => {
  const key = keyOf(asked.address)
  const item = key && (await lookUp(asked, key))
  return item ? toNode(item, asked.settings) : undefined
}

export const workItem = async (asked: Asked<Settings>) => {
  const key = keyOf(asked.address)
  const item = key && (await lookUp(asked, key))
  return item ? toDetails(item, asked.settings) : undefined
}

export const workFind = async (asked: Asked<Settings, { keys?: string[]; text?: string }>) => {
  const { keys = [], text } = asked.input
  const wanted = keys.filter(isKey)
  const byKey = wanted.length > 0 ? await readTickets(asked, wanted) : []
  const named = byKey.filter(item => wanted.includes(item.key))
  const byText = text ? await searchText(asked, text) : []

  const addresses = [...named, ...byText].map(item => addressOf(item.key))
  return { addresses: [...new Set(addresses)] }
}

export const workStatuses = async (asked: Asked<Settings>) => {
  const key = requiredKey(asked.address)
  const statuses = await statusesOf(jiraApi(asked), key, asked.settings)
  return { statuses }
}

export const workCreate = (asked: Asked<Settings, NewTicket>) => {
  const type = asked.input.type || asked.settings.defaultType
  return createTicket(asked, { ...asked.input, type })
}

export const workUpdate = (asked: Asked<Settings, TicketChange>) =>
  updateTicket(asked, requiredKey(asked.address), asked.input)

export const workMove = (asked: Asked<Settings, { status: string; userAnswer: string }>) =>
  moveTicket(asked, requiredKey(asked.address), asked.input)
