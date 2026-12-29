import { expect, test } from 'bun:test'

import type { Core } from '@imhalawa/forge-sdk'
import { viewTree } from '../src/queries/read-tree'

const SETTINGS = { under: ['work.contains'], depth: 5 }

const link = (from: string, to: string) => ({ from, name: 'work.contains', to, by: 'test', at: 0 })

const fakeCore = (links: unknown[], answers: Record<string, object>, lastGood: Record<string, object> = {}) => {
  const commits: unknown[] = []
  const core = {
    links: async () => links,
    requestMany: async (_: string, addresses: string[]) => addresses.map(address => ({ address, ...answers[address] })),
    requestEveryone: async () => [],
    list: async () => Object.entries(lastGood).map(([key, value]) => ({ key, value, version: 1 })),
    commit: async (commit: unknown) => commits.push(commit),
  }
  return { core: core as unknown as Core, commits }
}

test('a loop ends with a reference', async () => {
  const { core } = fakeCore([link('a:1', 'a:2'), link('a:2', 'a:1')], {})

  const { roots } = await viewTree(core, SETTINGS, 'a:1')

  expect(roots[0]?.children?.[0]?.children?.[0]).toEqual({ address: 'a:1', node: { label: 'a:1' }, isReference: true })
})

test('an address reached twice is shown in full once', async () => {
  const links = [link('a:1', 'a:2'), link('a:1', 'a:3'), link('a:2', 'a:4'), link('a:3', 'a:4'), link('a:4', 'a:5')]
  const { core } = fakeCore(links, {})

  const { roots } = await viewTree(core, SETTINGS, '')
  const [first, second] = roots[0]?.children ?? []

  expect(roots.map(root => root.address)).toEqual(['a:1'])
  expect(first?.children?.[0]?.children).toHaveLength(1)
  expect(second?.children?.[0]?.isReference).toBe(true)
  expect(second?.children?.[0]?.children).toBeUndefined()
})

test('an address nobody answers for is shown as written', async () => {
  const { core, commits } = fakeCore([], { 'x:9': { problem: { code: 'no-answer', message: '' } } })

  const { roots } = await viewTree(core, SETTINGS, 'x:9')

  expect(roots).toEqual([{ address: 'x:9', node: { label: 'x:9' } }])
  expect(commits).toHaveLength(0)
})

test('a row the tree cannot draw says so, and leaves the others alone', async () => {
  const answers = { 'a:1': { value: { label: 'Widget' } }, 'a:2': { value: { label: 'Gadget', counts: 'three' } } }
  const { core } = fakeCore([link('a:1', 'a:2')], answers)

  const { roots } = await viewTree(core, SETTINGS)

  expect(roots[0]?.node.label).toBe('Widget')
  expect(roots[0]?.children?.[0]?.node).toMatchObject({ label: 'a:2', note: expect.stringContaining('counts') })
})

test('a slow plugin shows the last good node', async () => {
  const answers = { 'a:1': { problem: { code: 'timeout', message: '' } } }
  const { core } = fakeCore([], answers, { 'a:1': { label: 'Widget' } })

  const { roots } = await viewTree(core, SETTINGS, 'a:1')

  expect(roots).toEqual([{ address: 'a:1', node: { label: 'Widget' }, isOld: true }])
})

test('a name another plugin offers is used only for an address without one', async () => {
  const answers = { 'a:2': { value: { label: 'Gadget' } } }
  const { core } = fakeCore([link('a:1', 'a:2')], answers)
  core.requestEveryone = (async () => [
    { address: 'a:1', value: { rows: [], label: 'ACME-1 Add widgets' } },
    { address: 'a:2', value: { rows: [], label: 'Other' } },
  ]) as unknown as Core['requestEveryone']

  const { roots } = await viewTree(core, SETTINGS)

  expect(roots[0]?.node.label).toBe('ACME-1 Add widgets')
  expect(roots[0]?.children?.[0]?.node.label).toBe('Gadget')
})
