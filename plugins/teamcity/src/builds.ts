import { type Connection, get } from './rest'
import type { States } from './types'

const FIELDS = 'build(id,number,state,status,webUrl,queuedDate,startDate,finishDate,revisions(revision(version)))'
const RECENT_COUNT = 30
const TEAMCITY_DATE = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)([+-]\d\d)(\d\d)$/u

export type Build = {
  number: string
  state: string
  status?: string
  revisions: string[]
  url?: string
  queuedAt?: number
  startedAt?: number
  finishedAt?: number
}

export type RawBuild = {
  id?: unknown
  number?: unknown
  state?: string
  status?: string
  webUrl?: string
  queuedDate?: string
  startDate?: string
  finishDate?: string
  revisions?: { revision?: { version?: string }[] }
}

const millisecondsOf = (date: string | undefined): number | undefined => {
  const match = TEAMCITY_DATE.exec(date ?? '')
  if (!match) return undefined
  const [, year, month, day, hour, minute, second, zoneHour, zoneMinute] = match
  return Date.parse(`${year}-${month}-${day}T${hour}:${minute}:${second}${zoneHour}:${zoneMinute}`)
}

export const buildOf = (raw: RawBuild, states: States): Build | undefined => {
  const state = states.state?.[raw.state ?? '']
  const status = raw.status ? (states.status?.[raw.status] ?? 'unmapped') : undefined
  if (!state || (state === 'finished' && status === 'unknown')) return undefined

  return {
    number: String(raw.number ?? raw.id),
    state,
    status,
    revisions: (raw.revisions?.revision ?? []).flatMap(revision => revision.version ?? []),
    url: raw.webUrl,
    queuedAt: millisecondsOf(raw.queuedDate),
    startedAt: millisecondsOf(raw.startDate),
    finishedAt: millisecondsOf(raw.finishDate),
  }
}

export const buildsOf = async (connection: Connection, buildTypeId: string, states: States): Promise<Build[]> => {
  const locator = `buildType:(id:${buildTypeId})`
  const queuePath = `buildQueue?locator=${locator}&fields=${FIELDS}`
  const recentPath = `builds?locator=${locator},running:any,canceled:any,count:${RECENT_COUNT}&fields=${FIELDS}`

  const queue = await get<{ build?: RawBuild[] }>(connection, queuePath)
  const recent = await get<{ build?: RawBuild[] }>(connection, recentPath)

  const all = [...(queue.build ?? []), ...(recent.build ?? [])]
  return all.flatMap(raw => buildOf(raw, states) ?? [])
}
