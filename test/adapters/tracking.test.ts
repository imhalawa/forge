import { expect, test } from 'claude-code/testing'

import { childrenOf, fetchItems, fetchPullRequests, jiraSourceOf, siteOf, workItemsOf } from '../../src/adapters/tracking'
import { read } from '../fixtures/states'

const issue = (key: string, type: string, category: string, parent?: string) => ({
  key, self: `https://acme.atlassian.net/rest/api/3/issue/${key}`,
  fields: { summary: `${key} summary`, issuetype: { name: type }, status: { name: category === 'done' ? 'Done' : 'In Progress', statusCategory: { key: category } }, ...(parent ? { parent: { key: parent } } : {}) },
})

const answer = (issues: unknown[]) => ({ content: [{ type: 'text', text: JSON.stringify({ issues }) }] })

test('a Jira tool call names its server and cloud; other tools name none', () => {
  expect(jiraSourceOf('mcp__acme-atlassian__getJiraIssue', { cloudId: 'cloud-1', issueIdOrKey: 'PROJ-12' }))
    .toEqual({ server: 'acme-atlassian', cloudId: 'cloud-1' })
  expect(jiraSourceOf('mcp__acme-atlassian__getConfluencePage', {})).toBeUndefined()
  expect(jiraSourceOf('Bash', {})).toBeUndefined()
})

test('work items, their parent and the site come out of a Jira answer', () => {
  const result = answer([issue('PROJ-12', 'Story', 'indeterminate'), issue('PROJ-13', 'Sub-task', 'done', 'PROJ-12')])
  const items = Object.fromEntries(workItemsOf(result, read).map(item => [item.key, item]))
  expect(items['PROJ-13']).toEqual({ key: 'PROJ-13', summary: 'PROJ-13 summary', type: 'Sub-task', status: 'Done', category: 'done', parent: 'PROJ-12' })
  expect(childrenOf(items, 'PROJ-12').map(item => item.key)).toEqual(['PROJ-13'])
  expect(siteOf(result)).toBe('https://acme.atlassian.net')
  expect(workItemsOf({ content: [{ type: 'text', text: 'not json' }] }, read)).toEqual([])
})

test('a Jira resolution takes its meaning from states.json, and an item with none carries no resolution', () => {
  const declined = issue('PROJ-14', 'Sub-task', 'done')
  const result = answer([{ ...declined, fields: { ...declined.fields, resolution: { name: "Won't Do" } } }, issue('PROJ-15', 'Sub-task', 'indeterminate')])
  const items = Object.fromEntries(workItemsOf(result, read).map(item => [item.key, item]))
  expect(items['PROJ-14']?.resolution).toBe('cancelled')
  expect(items['PROJ-15']).not.toHaveProperty('resolution')
})

test('an epic gets one more query for its stories\' sub-tasks', async () => {
  const queries: string[] = []
  const call = async (server: string, tool: string, input: Record<string, unknown>) => {
    queries.push(String(input.jql))
    return queries.length === 1
      ? answer([issue('PROJ-1', 'Epic', 'indeterminate'), issue('PROJ-2', 'Story', 'new', 'PROJ-1')])
      : answer([issue('PROJ-3', 'Sub-task', 'new', 'PROJ-2')])
  }
  const items = await fetchItems(call, { server: 'acme-atlassian', cloudId: 'cloud-1' }, ['PROJ-1'], read)
  expect(queries).toEqual(['key in (PROJ-1) OR parent in (PROJ-1)', 'parent in (PROJ-2)'])
  expect(items.map(item => item.key)).toEqual(['PROJ-1', 'PROJ-2', 'PROJ-3'])
})

test('PRs come from gh search, six keys per query joined by OR, matched by the key in the title', async () => {
  const commands: string[][] = []
  const run = async (argv: string[]) => {
    commands.push(argv)
    return { exitCode: 0, stdout: JSON.stringify([{ number: 41, title: 'PROJ-13 Drop the flag', state: 'merged', url: 'https://github.com/acme/acme-api/pull/41', repository: { nameWithOwner: 'acme/acme-api' } }]) }
  }
  const keys = ['PROJ-1', 'PROJ-2', 'PROJ-3', 'PROJ-4', 'PROJ-5', 'PROJ-6', 'PROJ-13']
  const linked = await fetchPullRequests(run, keys, read)
  expect(commands[0]!.slice(0, 5)).toEqual(['gh', 'search', 'prs', 'PROJ-1', 'OR'])
  expect(commands[1]!.slice(3, 4)).toEqual(['PROJ-13'])
  expect(linked['PROJ-13']![0]).toEqual({ number: 41, title: 'PROJ-13 Drop the flag', state: 'merged', url: 'https://github.com/acme/acme-api/pull/41', repository: 'acme/acme-api' })
})
