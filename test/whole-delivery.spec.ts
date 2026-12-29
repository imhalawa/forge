import { afterAll, beforeAll, expect, test } from 'bun:test'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { callTool } from '../plugins/claude/src/mcp/agent-tools'
import { newRepository } from '../plugins/git/test/repository'
import { madeUpVendor, makeForge, shippedPlugin } from './running-forge'

type Step = { who: string; about: string }
type Part = { state: string; worktree?: string }
type Run = {
  record: { lanes: Part[] }
  questions: { id: string }[]
}

const ADDRESS = 'delivery:ACME-1'
const PULL_REQUEST = 'https://github.com/acme/acme-api/pull/7'
const TEST_MILLISECONDS = 60_000
const forge = makeForge('forge-delivery-')
const { core } = forge
let program: Bun.Subprocess

const command = (name: string, address: string, input: unknown) =>
  core.request<object>(name, { address, input, commandId: crypto.randomUUID() })

const change = (changes: object) => callTool(core, 'change-run', { address: ADDRESS, ...changes })
const readRun = () => core.request<Run>('read-run', { address: ADDRESS })
const partIs = (state: string) => async () => (await readRun())?.record.lanes[0]?.state === state

const nextSteps = async (): Promise<string[]> => {
  const { steps } = await core.request<{ steps: Step[] }>('list-next-actions', { address: ADDRESS })
  return steps.map(({ who, about }) => `${who}: ${about}`)
}

beforeAll(async () => {
  await forge.build({
    git: shippedPlugin('git'),
    review: shippedPlugin('review'),
    delivery: shippedPlugin('delivery'),
    github: madeUpVendor('github'),
    teamcity: madeUpVendor('teamcity'),
    claude: madeUpVendor('claude'),
  })
  program = forge.start()
  await forge.waitUntil(forge.isReady)
}, TEST_MILLISECONDS)

afterAll(() => forge.stop(program))

test('a ticket goes from its plan to done, and only you approve and merge', async () => {
  const { folder } = await newRepository()
  await core.call('settings.save', { plugin: 'delivery', values: { startsBuilding: true } })

  const criteria = ['Widgets are listed']
  const part = { pr: 'S1·1', subTask: 'ACME-2', name: 'List widgets', repo: folder, base: 'main', criteria }
  await change({ plan: { prs: [part], done: [{ criterion: 'Widgets are listed', by: 'forge' }] } })

  await forge.waitUntil(async () => existsSync((await readRun()).record.lanes[0]?.worktree ?? 'none'))
  await forge.waitUntil(partIs('building'))
  const worktree = (await readRun()).record.lanes[0]!.worktree!
  writeFileSync(join(worktree, 'widgets.txt'), 'one\n')
  await change({ changeLane: { id: 'wt-1', changes: { state: 'review' } } })
  expect(await nextSteps()).toEqual(['you: List widgets is ready for your review.'])

  const message = 'ACME-1 list the widgets'
  const commit = () => callTool(core, 'commit-staged-files', { address: `git:${worktree}`, message })
  await expect(commit()).rejects.toThrow('Nothing is staged')

  const { files } = await core.request<{ files: { path: string; version: string }[] }>(
    'read-review', { address: `git:${worktree}` },
  )
  const versions = Object.fromEntries(files.map(({ path, version }) => [path, version]))
  await command('approve-review', `git:${worktree}`, { versions })
  await forge.waitUntil(partIs('approved'))
  await commit()
  await callTool(core, 'push-branch', { address: `git:${worktree}` })

  await change({ changeLane: { id: 'wt-1', changes: { state: 'open', prUrl: PULL_REQUEST } } })
  await core.publish({ name: 'change-updated', address: 'github:acme/acme-api/7', data: { state: 'open' } })
  await forge.waitUntil(partIs('call'))
  await expect(callTool(core, 'answer-question', {})).rejects.toThrow('no tool')

  const [question] = (await readRun()).questions
  await command('answer-question', ADDRESS, { question: question!.id, answer: 'Merge' })
  const isLive = async () => (await nextSteps()).includes('agent: Check this: Widgets are listed')
  await forge.waitUntil(isLive)

  await change({ verify: { 0: 'passed' } })
  expect(await nextSteps()).toEqual(['agent: Clean up the worktrees and branches of this delivery.'])
  expect(await callTool(core, 'remove-worktree', { address: `git:${worktree}` })).toEqual({ isRemoved: true })
  await change({ cleanup: { 'ACME-2': { worktrees: true, branches: true, sessions: true, closed: true } } })
  expect(await nextSteps()).toEqual(['forge: The ticket is done.'])
}, TEST_MILLISECONDS)
