import { expect, test } from 'bun:test'

import { withAskingAgents } from '../page/src/domain/asking-agents'
import type { CoreEvent } from '../page/src/domain/core-event'
import { mergedEachWeek } from '../page/src/domain/history'
import { needsOfTask, waitingOn } from '../page/src/domain/needs'
import { hostsFor, isOver, nestedUnder, subAgentsFrom } from '../page/src/domain/nesting'
import { missingIn, newWorkFrom } from '../page/src/domain/new-work'
import { pageAfterClosing, withPage } from '../page/src/domain/open-pages'
import type { PluginOverview } from '../page/src/domain/plugin'
import { type Link, type Session, sessionsFor, sessionsFrom } from '../page/src/domain/session'
import type { DrawnNode, RowNode } from '../page/src/domain/tree-node'
import { finishedParts, itemOf, needsYouIn, taskWith, toldBy, wholeStanding } from '../page/src/domain/work-item'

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

test('counts a merged pull request once, in the week it merged', () => {
  const now = Date.UTC(2026, 11, 28)
  const day = 86_400_000
  const event = (id: number, address: string, state: string, daysAgo: number) =>
    ({ id, name: 'change-updated', address, data: { state }, at: now - daysAgo * day }) as CoreEvent
  const events = [event(1, 'github:7', 'merged', 9), event(2, 'github:7', 'merged', 1), event(3, 'github:8', 'open', 1)]

  expect(mergedEachWeek(events, now).map(({ amount }) => amount)).toEqual([0, 0, 1, 0])
})

test('offers only new work that a running plugin can do', () => {
  const plugin = { id: 'claude', name: 'Claude Code', state: 'running', manifest: { offers: ['start-session'] } }
  const kinds = newWorkFrom([plugin as unknown as PluginOverview])

  expect(kinds.map(({ command, from }) => `${command} ${from}`)).toEqual(['start-session Claude Code'])
  expect(missingIn(kinds[0]!, { title: 'Look', folder: ' ' })).toEqual(['Folder', 'What should it do?'])
})

test('a page opens once, and closing it shows its neighbour', () => {
  const work = { hash: '#/work/one', title: 'One', icon: 'work' } as const
  const review = { hash: '#/review/two', title: 'Two', icon: 'review' } as const
  const pages = withPage(withPage(withPage([], work), review), { ...work, title: 'New name' })

  expect(pages.map(({ title }) => title)).toEqual(['New name', 'Two'])
  expect(pageAfterClosing(pages, review.hash)).toBe(work.hash)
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

test('nests sessions and sub-agents under the one they are part of, also when that is a loop', () => {
  const session = (address: string, partOf?: string): Session =>
    ({ address, partOf, node: { label: address }, standing: 'working', isGone: false })
  const facts = { title: 'Look', state: 'finished' as const, since: 1 }
  const [subAgent] = subAgentsFrom([{ value: { agents: [{ ...facts, address: 'b/1', partOf: 'b' }] } }])
  const everyone = [session('a'), session('b', 'a'), session('c'), subAgent!]
  const told = (roots: Session[], all: Session[]) =>
    nestedUnder(roots, all).map(({ session: { address }, level }) => `${level} ${address}`)

  expect(told([everyone[1]!, everyone[0]!], everyone)).toEqual(['0 a', '1 b', '2 b/1'])
  expect(told([everyone[1]!], everyone)).toEqual(['0 b', '1 b/1'])
  expect(hostsFor(everyone[0]!, everyone).map(({ address }) => address)).toEqual(['c'])
  expect(isOver({ session: subAgent!, level: 2 })).toBe(true)

  const loop = [session('a', 'b'), session('b', 'a')]
  expect(told([loop[0]!], loop)).toEqual(['0 a', '1 b'])
})

test('counts an asking agent once, on the row that needs you or by itself', () => {
  const asking = (address: string): Session =>
    ({ address, node: { label: address }, standing: 'needsYou', isGone: false })
  const shown = needsOfTask(task)[0]!.item.address

  expect(waitingOn([task], [asking(shown), asking('claude:elsewhere')]).amount).toBe(needsOfTask(task).length + 1)
})
