import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { newestLines } from '../src/adapters/session-file'
import { conversationIn } from '../src/domain/conversation'

const said = (type: string, content: unknown, more: object = {}) =>
  JSON.stringify({ type, message: { content }, timestamp: '2026-12-28T10:00:00Z', ...more })

test('shows what you and the agent wrote, and what the agent did', () => {
  const { messages, steps } = conversationIn([
    said('user', 'List the widgets<system-reminder>Hidden</system-reminder>'),
    said('assistant', [{ type: 'thinking', thinking: 'Hidden' }]),
    said('assistant', [{ type: 'tool_use', name: 'Read', input: { file_path: '/acme-api/widget.ts' } }]),
    said('user', [{ type: 'tool_result', content: 'Hidden' }]),
    said('assistant', [{ type: 'text', text: 'There are two.' }]),
  ])

  expect(messages.map(({ from, text }) => `${from}: ${text}`)).toEqual([
    'you: List the widgets',
    'agent: There are two.',
  ])
  expect(steps.map(({ tool, about }) => `${tool} ${about}`)).toEqual(['Read /acme-api/widget.ts'])
})

test('leaves out what nobody wrote', () => {
  const { messages } = conversationIn([
    said('user', '<command-name>/clear</command-name>'),
    said('user', 'Extra', { isMeta: true }),
    said('user', 'Summary', { isCompactSummary: true }),
    said('assistant', [{ type: 'text', text: 'From a sub-agent' }], { isSidechain: true }),
    'half a line',
    '',
  ])

  expect(messages).toEqual([])
})

test('finds the file of a session in any project', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-claude-'))
  mkdirSync(join(folder, 'projects', 'acme'), { recursive: true })
  writeFileSync(join(folder, 'projects', 'acme', 'one.jsonl'), 'first\nsecond')

  expect(await newestLines({ sessionId: 'one' }, folder)).toEqual(['first', 'second'])
  expect(await newestLines({ sessionId: 'two' }, folder)).toBeUndefined()
  expect(await newestLines({ sessionId: 'one' }, join(folder, 'nowhere'))).toBeUndefined()
})
