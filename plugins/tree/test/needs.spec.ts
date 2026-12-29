import { expect, test } from 'bun:test'

import type { Core } from '@imhalawa/forge-sdk'
import listNeeds from '../src/queries/list-tree-needs'

const link = (from: string, name: string, to: string) => ({ from, name, to, by: 'test', at: 1 })
const links = [
  link('jira:1', 'work.contains', 'jira:2'), link('jira:1', 'work.contains', 'jira:3'),
  link('jira:3', 'work.built-in', 'git:/work'), link('claude:one', 'agent.works-on', 'git:/work'),
]
const asking = { label: 'List widgets', state: 'waiting', tone: 'attention', note: 'Which one?' }
const core = {
  links: async ({ names }: { names: string[] }) => links.filter(one => names.includes(one.name)),
  requestMany: async (_: string, addresses: string[]) =>
    addresses.map(address => (address === 'claude:one' ? { address, value: asking } : { address })),
  requestEveryone: async () => [],
  list: async () => [],
  commit: async () => ({}),
} as unknown as Core

test('a linked agent that asks shows at its part', async () => {
  const answer = await listNeeds({ core, settings: { under: ['work.contains'], depth: 5 } } as never)

  expect(answer.needs).toEqual([{
    id: 'claude:one', address: 'claude:one', title: 'List widgets', why: 'Which one? In “3”',
    href: '#/work/jira%3A1/jira%3A3', actions: [{ label: 'Answer', open: 'claude:one' }],
  }])
})
