import type { RowNode } from './tree-node'
import { type Standing, standingOf } from './work-item'

export type Link = { from: string; name: string; to: string; at: number }

export type Answered<Value> = { address?: string; value?: Value }

export type SessionFacts = {
  state: string
  since?: number
  note?: string
  title?: string
  folder?: string
  partOf?: string
  context?: number
  tokens?: number
}

export type Session = {
  address: string
  node: RowNode
  standing: Standing
  isGone: boolean
  isSubAgent?: boolean
  partOf?: string
  since?: number
  folder?: string
  context?: number
  tokens?: number
}

export const SESSION_LINKS = ['agent.works-on', 'agent.follows']
export const FOLDER_LINKS = ['work.built-in', 'change.built-in']
const GONE = 'gone'
const MOST_SESSIONS = 200
const SESSION_WORDS: Record<string, string> = {
  working: 'Working',
  waiting: 'Needs you',
  idle: 'Waiting',
  gone: 'Stopped',
}

export const sessionAddresses = (links: Link[]): string[] => {
  const newestFirst = links.filter(({ name }) => SESSION_LINKS.includes(name)).toSorted((one, two) => two.at - one.at)
  return [...new Set(newestFirst.map(({ from }) => from))].slice(0, MOST_SESSIONS)
}

const rankOf = ({ isGone, standing }: Session): number => {
  if (isGone) return 2
  return standing === 'needsYou' ? 0 : 1
}

export const sessionsFrom = (nodes: Answered<RowNode>[], facts: Answered<SessionFacts>[]): Session[] => {
  const factsOf = new Map(facts.map(({ address, value }) => [address, value]))
  const sessions = nodes.flatMap(({ address, value: node }): Session[] => {
    if (!address || !node) return []
    const own = factsOf.get(address)
    const isGone = (own?.state ?? node.state) === GONE
    const words = SESSION_WORDS[node.state ?? ''] ?? node.state
    return [{
      address,
      node: { ...node, state: words },
      standing: standingOf(node),
      isGone,
      since: own?.since,
      folder: own?.folder,
      partOf: own?.partOf,
      context: own?.context,
      tokens: own?.tokens,
    }]
  })
  return sessions.toSorted((one, two) => rankOf(one) - rankOf(two) || (two.since ?? 0) - (one.since ?? 0))
}

export const sessionsFor = (sessions: Session[], links: Link[], addresses: string[]): Session[] => {
  const wanted = new Set(addresses)
  const folders = links.filter(({ name, from }) => FOLDER_LINKS.includes(name) && wanted.has(from))
  folders.forEach(({ to }) => wanted.add(to))

  const linked = links.filter(({ name, to }) => SESSION_LINKS.includes(name) && wanted.has(to))
  const found = new Set(linked.map(({ from }) => from))
  return sessions.filter(({ address }) => found.has(address))
}

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const timeSince = (since: number | undefined, now = Date.now() / 1000): string => {
  if (since === undefined) return ''
  const seconds = Math.max(0, now - since)
  if (seconds < MINUTE) return 'Just now'
  if (seconds < HOUR) return `${Math.floor(seconds / MINUTE)} min`
  if (seconds < DAY) return `${Math.floor(seconds / HOUR)} h`
  const days = Math.floor(seconds / DAY)
  return days === 1 ? '1 day' : `${days} days`
}
