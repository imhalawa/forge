import { expect, test } from 'bun:test'

import type { Link, PluginContext } from '@imhalawa/forge-sdk'
import { jiraApi, type JiraApi } from '../src/adapters/jira'
import { moveInJira } from '../src/commands/move-ticket'
import refreshTickets from '../src/jobs/refresh-tickets'
import { deliveryLinks, familyLinks } from '../src/domain/ticket-links'
import type { Ticket } from '../src/domain/ticket'
import type { Settings } from '../src/settings'

const context = {
  settings: { site: 'acme.example' },
  core: { get: async () => undefined },
} as unknown as PluginContext<Settings>

const fakeApi = (moved: string[]): JiraApi => ({
  search: async () => ({}),
  transitions: async () => ({ transitions: [{ id: '7', to: { name: 'Done' } }] }),
  transition: async (_, transitionId) => moved.push(transitionId),
  create: async () => ({}),
  update: async () => ({}),
})

const link = (from: string, name: string, to: string): Link => ({ from, name, to, by: 'jira', at: 0 })

const item = { key: 'ACME-2', parent: 'ACME-1', blockers: [] } as unknown as Ticket

test('does not move without an answer of the user', async () => {
  const moved: string[] = []
  const attempt = moveInJira(context, 'ACME-1', { status: 'Done', userAnswer: '  ' }, fakeApi(moved))

  await expect(attempt).rejects.toThrow('approval is missing')
  expect(moved).toEqual([])
})

test('moves by status name, and names the possible ones otherwise', async () => {
  const moved: string[] = []

  await moveInJira(context, 'ACME-1', { status: 'done', userAnswer: 'yes' }, fakeApi(moved))
  const attempt = moveInJira(context, 'ACME-1', { status: 'Later', userAnswer: 'yes' }, fakeApi(moved))

  await expect(attempt).rejects.toThrow('Available: Done.')
  expect(moved).toEqual(['7'])
})

test('leaves Jira alone in the background until it is set up', async () => {
  await expect(refreshTickets(context)).resolves.toBeUndefined()
})

test('says which settings are missing', () => {
  expect(() => jiraApi(context.settings)).toThrow('Jira is not set up')
})

test('removes only links about tickets that were read', () => {
  const own = [
    link('jira:ACME-9', 'work.contains', 'jira:ACME-2'),
    link('jira:ACME-9', 'work.contains', 'jira:ACME-8'),
    link('jira:ACME-2', 'work.waits-on', 'jira:ACME-3'),
  ]

  const { links, unlinks } = familyLinks([item], own)

  expect(links).toEqual([{ from: 'jira:ACME-1', name: 'work.contains', to: 'jira:ACME-2' }])
  expect(unlinks.map(unlink => unlink.to)).toEqual(['jira:ACME-2', 'jira:ACME-3'])
})

test('drops a pull request that no longer carries the key', () => {
  const own = [link('jira:ACME-2', 'work.delivers', 'github:acme/acme-api/1')]
  const found = [{ address: 'github:acme/acme-api/2', key: 'ACME-2' }]

  const { links, unlinks } = deliveryLinks(['ACME-2'], found, own)

  expect(links.map(added => added.to)).toEqual(['github:acme/acme-api/2'])
  expect(unlinks.map(unlink => unlink.to)).toEqual(['github:acme/acme-api/1'])
})

test('sends the token as basic sign-in to the site', async () => {
  const asked: { url: string; options: RequestInit }[] = []
  const settings = { site: 'acme.example', email: 'someone@acme.example', token: 'secret' } as Settings
  const api = jiraApi(settings, async (url, options) => {
    asked.push({ url, options })
    return new Response('{}')
  })

  await api.transitions('ACME-1')

  expect(asked[0]?.url).toBe('https://acme.example/rest/api/2/issue/ACME-1/transitions')
  expect(asked[0]?.options.headers).toMatchObject({ Authorization: expect.stringMatching('Basic ') })
})
