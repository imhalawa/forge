import { expect, test } from 'bun:test'
import { withAskingAgents } from '@imhalawa/forge-sdk/work/asking-agents'
import { needsOfTask } from '@imhalawa/forge-sdk/work/needs'
import { type Link, type Session, sessionsFor, sessionsFrom } from '@imhalawa/forge-sdk/work/session'
import type { DrawnNode, RowNode } from '@imhalawa/forge-sdk/work/tree-node'
import { finishedParts, itemOf, needsYouIn, taskWith, toldBy, wholeStanding } from '@imhalawa/forge-sdk/work/work-item'

import { subAgentsFrom } from '../page/src/domain/nesting'
import { pageAfterClosing, withPage } from '../page/src/domain/open-pages'

const drawn = (address: string, node: Partial<RowNode>, children: DrawnNode[] = []): DrawnNode =>
  ({ address, node: { label: address, ...node }, children })

const waitingDeploy = drawn('deploy:7', {
  tone: 'attention',
  rows: [
    { label: 'Testing', tone: 'good', icon: 'done' },
    { label: 'Production', tone: 'attention', state: 'waiting for you' },
  ],
})
const merged = drawn('github:7', { tone: 'active', icon: 'merged', state: 'Merged' }, [waitingDeploy])
const task = itemOf(drawn('jira:1', { tone: 'active' }, [
  drawn('jira:2', { tone: 'good', icon: 'done', state: 'Done' }),
  drawn('jira:3', { tone: 'active' }, [merged]),
]))

test('names the one thing that needs you, and not what is around it', () => {
  expect(needsYouIn(task).map(({ node }) => node.label)).toEqual(['Production'])
  expect(wholeStanding(task)).toBe('needsYou')
  expect(toldBy(task)).toBe('Waiting for you')
  expect(finishedParts(task)).toBe(1)
})

test('an open pull request with good news is not finished', () => {
  const open = itemOf(drawn('github:8', { tone: 'good', icon: 'pull-request', state: 'Open' }))
  expect(wholeStanding(open)).toBe('working')
})

test('a finished task stays finished when something under it never started', () => {
  const done = itemOf(drawn('jira:4', { tone: 'good', icon: 'done' }, [drawn('jira:5', {})]))
  expect(wholeStanding(done)).toBe('finished')
})

test('finds the task that holds an address', () => {
  expect(taskWith([task], 'github:7')?.address).toBe('jira:1')
  expect(taskWith([task], 'github:9')).toBeUndefined()
})

test('an agent belongs to a task through the folder it works in', () => {
  const link = (from: string, name: string, to: string): Link => ({ from, name, to, at: 1 })
  const links = [
    link('jira:3', 'work.built-in', 'git:/work/widget'),
    link('claude:one', 'agent.works-on', 'git:/work/widget'),
    link('claude:two', 'agent.works-on', 'git:/work/other'),
  ]
  const nodes = ['claude:one', 'claude:two'].map(address => ({ address, value: { label: address, state: 'idle' } }))
  const sessions = sessionsFrom(nodes, [])

  expect(sessionsFor(sessions, links, ['jira:3']).map(({ address }) => address)).toEqual(['claude:one'])
  expect(sessions[0]?.node.state).toBe('Waiting')
})

test('a page opens once, and closing it shows its neighbour', () => {
  const work = { hash: '#/work/one', title: 'One', icon: 'work' } as const
  const shown = { hash: '#/view/two', title: 'Two', icon: 'eye', titleKey: 'two' } as const
  const pages = withPage(withPage(withPage([], work), shown), { ...work, title: 'New name' })

  expect(pages.map(({ title }) => title)).toEqual(['New name', 'Two'])
  expect(pageAfterClosing(pages, shown.hash)).toBe(work.hash)
  expect(pageAfterClosing([work], work.hash)).toBe('#/home')
})

test('a question of an agent shows at the part it works on, with a way to answer', () => {
  const link = (from: string, name: string, to: string): Link => ({ from, name, to, at: 1 })
  const links = [link('jira:3', 'work.built-in', 'git:/work'), link('claude:one', 'agent.works-on', 'git:/work')]
  const node: RowNode = { label: 'List widgets', state: 'waiting', tone: 'attention', note: 'Which one?' }
  const plain = itemOf(drawn('jira:1', {}, [drawn('jira:2', {}), drawn('jira:3', {})]))

  const sessions = sessionsFrom([{ address: 'claude:one', value: node }], [])
  const [asked] = withAskingAgents([plain], sessions, links)
  const [need, ...others] = needsOfTask(asked!)

  expect(others).toEqual([])
  expect(`${need?.title}, ${need?.why}`).toBe('List widgets, Which one? In “3”')
  expect(need?.part.address).toBe('jira:3')
  expect(need?.item.node.actions).toEqual([{ label: 'Answer', open: 'claude:one' }])
})

test('a sub-agent is a session under its own, gone once it no longer works', () => {
  const facts = { address: 'b/1', title: 'Look', partOf: 'b', state: 'finished' as const, since: 1 }
  const [subAgent] = subAgentsFrom([{ value: { agents: [facts] } }])

  expect(subAgent).toMatchObject({ partOf: 'b', isSubAgent: true, isGone: true, standing: 'finished' })
})
