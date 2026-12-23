import type { Core } from '@imhalawa/forge-sdk'

import type { Settings } from '../settings'
import { answerOf } from './jira-answers'
import type { JiraApi } from './jira-connection'
import { oldSource } from './old-tickets'

const DEFAULT_SERVER = 'claude_ai_Atlassian_Rovo'
const SEARCH_FIELDS = ['summary', 'status', 'issuetype', 'parent', 'issuelinks']
const SEARCH_LIMIT = 100
const WRITE_FAILURE = 'unknown-outcome'
const MARKDOWN = 'markdown'

export const agentApi = (core: Core, settings: Settings): JiraApi => {
  const old = oldSource()
  const server = settings.server || old.server || DEFAULT_SERVER
  const cloudId = settings.cloudId || settings.site || old.cloudId

  const call = async (name: string, input: Record<string, unknown>, code?: string): Promise<unknown> => {
    const tool = `mcp__${server}__${name}`
    const options = { input: { tool, input: { cloudId, ...input } }, actionId: crypto.randomUUID() }
    const { result } = await core.request<{ result: unknown }>('use-agent-tool', options)
    return answerOf(result, code)
  }

  return {
    search: jql => call('searchJiraIssuesUsingJql', { jql, fields: SEARCH_FIELDS, maxResults: SEARCH_LIMIT }),

    transitions: key => call('getTransitionsForJiraIssue', { issueIdOrKey: key }),

    transition: (key, transitionId) => {
      const input = { issueIdOrKey: key, transition: { id: transitionId } }
      return call('transitionJiraIssue', input, WRITE_FAILURE)
    },

    create: ({ title, project, type, text, parent }) => {
      const input = {
        projectKey: project,
        issueTypeName: type,
        summary: title,
        description: text,
        parent,
        contentFormat: MARKDOWN,
      }
      return call('createJiraIssue', input, WRITE_FAILURE)
    },

    update: (key, { title, text }) => {
      const fields = { summary: title, description: text }
      const input = { issueIdOrKey: key, fields, contentFormat: MARKDOWN }
      return call('editJiraIssue', input, WRITE_FAILURE)
    },
  }
}
