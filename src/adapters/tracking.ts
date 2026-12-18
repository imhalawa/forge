import { keysIn } from '../state/registry'
import type { StateReader } from '../state/vendor-states'

import type { JiraSource, LinkedPullRequest, TrackedItem as WorkItem, Tracking } from '../../types'

export type { JiraSource, LinkedPullRequest, Tracking, WorkItem }

export const NO_TRACKING: Tracking = { items: {}, pullRequests: {} }

const MCP_TOOL = /^mcp__(.+)__(.+)$/u
const ISSUE_API = /\/rest\/api\/.*$/u
const JIRA_TOOL = /jira/iu

export const jiraSourceOf = (tool: string, input: Record<string, unknown>): JiraSource | undefined => {
  const [, server, name] = tool.match(MCP_TOOL) ?? []
  if (!server || !name || !JIRA_TOOL.test(name)) return undefined
  return typeof input.cloudId === 'string' ? { server, cloudId: input.cloudId } : { server }
}

const textOf = (result: unknown): string => {
  if (typeof result === 'string') return result
  const content = (result as { content?: { type?: string; text?: string }[] } | null)?.content
  if (Array.isArray(content)) return content.map(block => block.text ?? '').join('\n')
  return JSON.stringify(result ?? '')
}

const parsed = (text: string): unknown => {
  try { return JSON.parse(text) } catch { return undefined }
}

const named = (value: unknown): string => (value as { name?: string } | null)?.name ?? ''

const workItemsIn = (value: unknown, read: StateReader, found: WorkItem[] = []): WorkItem[] => {
  if (Array.isArray(value)) { for (const entry of value) workItemsIn(entry, read, found); return found }
  if (!value || typeof value !== 'object') return found
  const candidate = value as { key?: unknown; fields?: Record<string, unknown> }
  if (typeof candidate.key === 'string' && keysIn(candidate.key)[0] === candidate.key && candidate.fields) {
    const fields = candidate.fields
    const parent = (fields.parent as { key?: string } | undefined)?.key
    const resolution = read('jira', 'resolution', named(fields.resolution))
    found.push({
      key: candidate.key, summary: String(fields.summary ?? ''), type: read('jira', 'type', named(fields.issuetype)), status: named(fields.status),
      category: read('jira', 'category', (fields.status as { statusCategory?: { key?: string } } | undefined)?.statusCategory?.key),
      ...(parent ? { parent } : {}),
      ...(resolution ? { resolution } : {}),
    })
  }
  for (const entry of Object.values(value)) if (entry && typeof entry === 'object') workItemsIn(entry, read, found)
  return found
}

export const workItemsOf = (result: unknown, read: StateReader): WorkItem[] => workItemsIn(parsed(textOf(result)), read)

const selfIn = (value: unknown): string | undefined => {
  if (!value || typeof value !== 'object') return undefined
  const own = (value as { self?: unknown }).self
  if (typeof own === 'string' && ISSUE_API.test(own)) return own.replace(ISSUE_API, '')
  for (const entry of Object.values(value)) { const found = selfIn(entry); if (found) return found }
  return undefined
}

export const siteOf = (result: unknown): string | undefined => selfIn(parsed(textOf(result)))

export const childrenOf = (items: Record<string, WorkItem>, key: string): WorkItem[] =>
  Object.values(items).filter(item => item.parent === key).sort((first, second) => first.key.localeCompare(second.key, undefined, { numeric: true }))

type Call = (server: string, tool: string, input: Record<string, unknown>) => Promise<unknown>
type Run = (argv: string[]) => Promise<{ exitCode: number; stdout: string }>

const FIELDS = ['summary', 'status', 'issuetype', 'parent', 'resolution']

const search = async (call: Call, source: JiraSource, jql: string, read: StateReader): Promise<WorkItem[]> =>
  workItemsOf(await call(source.server, 'searchJiraIssuesUsingJql', { ...(source.cloudId ? { cloudId: source.cloudId } : {}), jql, fields: FIELDS, maxResults: 100 }), read)

export const fetchItems = async (call: Call, source: JiraSource, keys: string[], read: StateReader): Promise<WorkItem[]> => {
  const list = keys.join(', ')
  const first = await search(call, source, `key in (${list}) OR parent in (${list})`, read)
  const epics = first.filter(item => item.type === 'epic').map(item => item.key)
  const stories = first.filter(item => item.parent && epics.includes(item.parent)).map(item => item.key)
  return stories.length === 0 ? first : [...first, ...await search(call, source, `parent in (${stories.join(', ')})`, read)]
}

const PULL_REQUEST_FIELDS = 'number,title,state,url,repository'

const KEYS_PER_SEARCH = 6

type SearchRow = { number: number; title: string; state: string; url: string; repository?: { nameWithOwner?: string } }

const searchPullRequests = async (run: Run, keys: string[]): Promise<SearchRow[]> => {
  const terms = keys.flatMap((key, index) => (index === 0 ? [key] : ['OR', key]))
  const out = await run(['gh', 'search', 'prs', ...terms, '--json', PULL_REQUEST_FIELDS, '--limit', '100']).catch(() => null)
  return out && out.exitCode === 0 ? (parsed(out.stdout) ?? []) as SearchRow[] : []
}

export const fetchPullRequests = async (run: Run, keys: string[], read: StateReader): Promise<Record<string, LinkedPullRequest[]>> => {
  const groups = Array.from({ length: Math.ceil(keys.length / KEYS_PER_SEARCH) }, (slot, index) => keys.slice(index * KEYS_PER_SEARCH, (index + 1) * KEYS_PER_SEARCH))
  const rows = (await Promise.all(groups.map(group => searchPullRequests(run, group)))).flat()
  const linked: Record<string, LinkedPullRequest[]> = {}
  for (const row of rows) {
    for (const key of keysIn(row.title).filter(found => keys.includes(found))) {
      (linked[key] ??= []).push({ number: row.number, title: row.title, state: read('github', 'pullRequest', row.state), url: row.url, repository: row.repository?.nameWithOwner ?? '' })
    }
  }
  return linked
}
