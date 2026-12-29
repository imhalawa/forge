import { beforeEach, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { startedSession } from '../session/src/domain/started-session'
import { Problem } from '@imhalawa/forge-sdk'
import nestSession from '../src/commands/nest-session'
import type { Session } from '../src/domain/session'
import { chatAddressOf } from '../src/domain/session-address'
import { QUIET_SECONDS, stateOfSubAgent } from '../src/domain/sub-agent'
import readSessionAgents from '../src/queries/read-session-agents'
import readSessionChat from '../src/queries/read-session-chat'
import type { Settings } from '../src/settings'
import { saveSession } from '../src/store/sessions'
import { fakeCore } from './fake-core'

const claudeFolder = mkdtempSync(join(tmpdir(), 'forge-nesting-'))
const settings: Settings = { model: '', permissionMode: '', program: 'claude', claudeFolder, folderAddress: '{folder}' }

let fake = fakeCore()
const asked = (address: string, input: object = {}) => ({ address, input, core: fake.core, settings }) as never
const nest = (address: string, partOf?: string) => nestSession(asked(address, partOf ? { partOf } : {}))
const stored = (id: string) => fake.documents.get(`sessions ${id}`) as Session

beforeEach(async () => {
  fake = fakeCore()
  for (const id of ['one', 'two', 'three']) await saveSession(fake.core, settings, id, { state: 'working' })
})

test('a session becomes part of another, stays so when it reports, and can be taken out', async () => {
  await nest('claude:two', 'claude:one')
  await saveSession(fake.core, settings, 'two', { state: 'idle' })

  expect(stored('two').partOf).toBe('claude:one')
  expect(fake.commits.at(-1)?.links).toEqual([{ from: 'claude:two', name: 'agent.part-of', to: 'claude:one' }])

  await nest('claude:two')
  expect(stored('two').partOf).toBeUndefined()
  expect(fake.commits.at(-1)?.unlinks).toEqual([{ from: 'claude:two', name: 'agent.part-of', to: 'claude:one' }])
})

test('a session is never part of itself, also not through others', async () => {
  await nest('claude:two', 'claude:one')
  await nest('claude:three', 'claude:two')

  expect(nest('claude:one', 'claude:one')).rejects.toThrow('placed under itself')
  expect(nest('claude:one', 'claude:three')).rejects.toThrow('placed under itself')
  expect(nest('claude:one', 'claude:nobody')).rejects.toThrow('no session with this id')
})

test('a save that meets a newer version is tried again, so no change is lost', async () => {
  const { commit } = fake.core
  let refusals = 2
  fake.core.commit = async asked => {
    refusals -= 1
    if (refusals >= 0) throw new Problem('changed', 'Newer.')
    return commit(asked)
  }

  await nest('claude:two', 'claude:one')
  expect(stored('two').partOf).toBe('claude:one')
})

test('lists the sub-agents of a session with what they do, and reads the chat of one', async () => {
  const folder = join(claudeFolder, 'projects', 'acme', 'one', 'subagents')
  mkdirSync(folder, { recursive: true })
  const write = (id: string, facts: object, content: object[]) => {
    const line = { type: 'assistant', isSidechain: true, message: { content } }
    writeFileSync(join(folder, `agent-${id}.meta.json`), JSON.stringify(facts))
    writeFileSync(join(folder, `agent-${id}.jsonl`), JSON.stringify(line))
  }
  const reads = { type: 'tool_use', name: 'Read', input: { file_path: 'widget.ts' } }
  write('a1', { agentType: 'Explore', description: 'Find the widgets' }, [reads])
  write('a2', { description: 'Count them', parentAgentId: 'a1', finished: true }, [{ type: 'text', text: 'Two.' }])

  const { agents } = await readSessionAgents(asked('claude:one'))
  const told = agents.map(({ title, partOf, state, note }) => [title, partOf, state, note])
  expect(told.toSorted()).toEqual([
    ['Count them', 'claude:one/a1', 'finished', undefined],
    ['Find the widgets', 'claude:one', 'working', 'Read: widget.ts'],
  ])

  const { items } = await readSessionChat(asked('claude:one/a2'))
  expect(items.map(({ text }) => text)).toEqual(['Two.'])
})

test('a sub-agent that is silent for long, or whose session is gone, no longer works', () => {
  const file = { id: 'a1', facts: {}, startedAt: 0, changedAt: 100 }

  expect(stateOfSubAgent(file, false, 100 + QUIET_SECONDS)).toBe('working')
  expect(stateOfSubAgent(file, false, 101 + QUIET_SECONDS)).toBe('stopped')
  expect(stateOfSubAgent(file, true, 100)).toBe('stopped')
})

test('refuses an address that points outside the session', () => {
  expect(() => chatAddressOf('claude:one/../two')).toThrow()
  expect(() => chatAddressOf('claude:one/a1/b')).toThrow()
})

test('knows which session an agent started', () => {
  const output = '{"address":"claude:1b2c-3d"}'

  expect(startedSession('mcp__plugin_forge-session_forge__start-session', output)).toBe('claude:1b2c-3d')
  expect(startedSession('Bash', output)).toBeUndefined()
})
