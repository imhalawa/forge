import type { Ticket, Transition } from '../domain/ticket'
import { isKey } from '../domain/ticket-key'
import { ticketUrl } from '../domain/ticket-page'

type Named = { name?: string }
type Status = Named & { statusCategory?: { key?: string } }
type Keyed = { key?: string }
type IssueLink = { type?: Named; inwardIssue?: Keyed }

type Fields = {
  summary?: string
  status?: Status
  issuetype?: Named & { hierarchyLevel?: number }
  parent?: { key?: string }
  issuelinks?: IssueLink[]
}

type Issue = { key: string; fields: Fields }

const EPIC_LEVEL = 1
const BLOCKS_LINK_TYPE = 'blocks'

const isIssue = (value: object): value is Issue => {
  const { key, fields } = value as { key?: unknown; fields?: unknown }
  return typeof key === 'string' && isKey(key) && !!fields && typeof fields === 'object'
}

const issuesIn = (value: unknown, found: Issue[] = []): Issue[] => {
  if (!value || typeof value !== 'object') return found
  if (!Array.isArray(value) && isIssue(value)) {
    found.push(value)
    return found
  }
  for (const entry of Object.values(value)) issuesIn(entry, found)
  return found
}

const blockersOf = (links: IssueLink[]): string[] => {
  const blocking = links.filter(link => link.type?.name?.toLowerCase() === BLOCKS_LINK_TYPE)
  return blocking.flatMap(link => (link.inwardIssue?.key ? [link.inwardIssue.key] : []))
}

const toTicket = ({ key, fields }: Issue, site: string): Ticket => ({
  key,
  title: fields.summary ?? '',
  status: fields.status?.name ?? '',
  category: fields.status?.statusCategory?.key ?? '',
  type: fields.issuetype?.name ?? '',
  isEpic: fields.issuetype?.hierarchyLevel === EPIC_LEVEL,
  parent: fields.parent?.key,
  url: ticketUrl(site, key),
  blockers: fields.issuelinks && blockersOf(fields.issuelinks),
})

export const ticketsIn = (answer: unknown, site: string): Ticket[] =>
  issuesIn(answer).map(issue => toTicket(issue, site))

export const transitionsIn = (answer: unknown): Transition[] => {
  type Listed = { id?: string; to?: Status }
  const listed = (answer as { transitions?: Listed[] }).transitions ?? []
  return listed.flatMap(({ id, to }) => {
    if (!id || !to?.name) return []
    return [{ id, status: to.name, category: to.statusCategory?.key ?? '' }]
  })
}
