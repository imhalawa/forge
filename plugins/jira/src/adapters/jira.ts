import { Problem } from '@imhalawa/forge-sdk'

import type { NewTicket, TicketChange, Transition } from '../domain/ticket'
import { siteUrl } from '../domain/ticket-page'
import type { Settings } from '../settings'
import { transitionsIn } from './jira-issues'

export type JiraApi = {
  search: (jql: string) => Promise<unknown>
  transitions: (key: string) => Promise<unknown>
  transition: (key: string, transitionId: string) => Promise<unknown>
  create: (ticket: NewTicket) => Promise<unknown>
  update: (key: string, change: TicketChange) => Promise<unknown>
}

type Fetcher = (url: string, options: RequestInit) => Promise<Response>

const API = '/rest/api/2'
const SEARCH_FIELDS = ['summary', 'status', 'issuetype', 'parent', 'issuelinks']
const SEARCH_LIMIT = 100
const BAD_REQUEST = 400
const SHOWN_LENGTH = 200
const MISSING = 'Jira is not set up: "Site", "Email" or "Token" is empty.'

export const listTransitions = async (api: JiraApi, key: string): Promise<Transition[]> => {
  const answer = await api.transitions(key)
  return transitionsIn(answer)
}

export const isSetUp = ({ site, email, token }: Settings): boolean => Boolean(siteUrl(site) && email && token)

export const jiraApi = (settings: Settings, fetcher: Fetcher = fetch): JiraApi => {
  const base = siteUrl(settings.site)
  const { email, token } = settings
  if (!isSetUp(settings)) throw new Problem('refused', MISSING, { fix: 'Fill them in under Jira settings.' })

  const credentials = Buffer.from(`${email}:${token}`).toString('base64')
  const headers = { 'Authorization': `Basic ${credentials}`, 'Content-Type': 'application/json' }

  const call = async (method: string, path: string, body?: unknown): Promise<unknown> => {
    const options = { method, headers, body: body && JSON.stringify(body) }
    const response = await fetcher(`${base}${API}${path}`, options as RequestInit)
    const text = await response.text()
    if (response.ok) return text ? JSON.parse(text) : {}

    const code = response.status === BAD_REQUEST ? 'invalid-input' : 'failed'
    const shown = text.slice(0, SHOWN_LENGTH)
    throw new Problem(code, `Jira returned HTTP ${response.status}: ${shown}`)
  }

  return {
    search: jql => call('POST', '/search/jql', { jql, fields: SEARCH_FIELDS, maxResults: SEARCH_LIMIT }),

    transitions: key => call('GET', `/issue/${key}/transitions`),

    transition: (key, transitionId) => call('POST', `/issue/${key}/transitions`, { transition: { id: transitionId } }),

    create: ({ title, project, type, text, parent }) => {
      const fields = {
        project: { key: project },
        issuetype: { name: type },
        summary: title,
        description: text,
        parent: parent ? { key: parent } : undefined,
      }
      return call('POST', '/issue', { fields })
    },

    update: (key, { title, text }) => call('PUT', `/issue/${key}`, { fields: { summary: title, description: text } }),
  }
}
