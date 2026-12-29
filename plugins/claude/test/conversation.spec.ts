import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { linesUntil, pathOf } from '../src/adapters/session-file'
import { glimpseOf } from '../src/adapters/session-glimpses'
import { conversationIn } from '../src/domain/conversation'
import type { Session } from '../src/domain/session'
import { toNode } from '../src/queries/read-tree-node'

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

test('shows a command you typed, and a question the agent asks you', () => {
  const command = '<command-name>/acme:plan</command-name><command-args>ACME-41</command-args>'
  const asks = { type: 'tool_use', name: 'AskUserQuestion', input: { questions: [{ question: 'Which widget?' }] } }
  const { messages } = conversationIn([said('user', command), said('assistant', [asks])])

  expect(messages.map(({ text }) => text)).toEqual(['/acme:plan ACME-41', 'Which widget?'])
})

test('leaves out what nobody wrote', () => {
  const { messages } = conversationIn([
    said('user', '<local-command-stdout>Cleared</local-command-stdout>'),
    said('user', [{ type: 'text', text: '[Request interrupted by user]' }]),
    said('user', [{ type: 'text', text: '[Request interrupted by user for tool use]' }]),
    said('user', 'Extra', { isMeta: true }),
    said('user', 'Summary', { isCompactSummary: true }),
    said('assistant', [{ type: 'text', text: 'From a sub-agent' }], { isSidechain: true }),
    'half a line',
    '',
  ])

  expect(messages).toEqual([])
})

test('finds the file of a session in any project, and reads back until it has enough', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-claude-'))
  const path = join(folder, 'projects', 'acme', 'one.jsonl')
  mkdirSync(join(folder, 'projects', 'acme'), { recursive: true })
  writeFileSync(path, `first\n${'x'.repeat(600_000)}\nlast`)

  expect(await pathOf({ sessionId: 'one' }, folder)).toBe(path)
  expect(await pathOf({ sessionId: 'two' }, folder)).toBeUndefined()
  expect(await pathOf({ sessionId: 'one' }, join(folder, 'nowhere'))).toBeUndefined()
  expect(await linesUntil(path, () => true)).toEqual(['last'])
  expect((await linesUntil(path, lines => lines.includes('first')))[0]).toBe('first')
})

test('a session is named by what it is about, and tells what it does or said last', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'forge-claude-'))
  const path = join(folder, 'projects', 'acme', 'one.jsonl')
  const title = JSON.stringify({ type: 'ai-title', aiTitle: 'Count the widgets' })
  const reads = said('assistant', [{ type: 'tool_use', name: 'Read', input: { file_path: 'widget.ts' } }])
  const answers = said('assistant', [{ type: 'text', text: 'There are two.\nMore' }])
  mkdirSync(join(folder, 'projects', 'acme'), { recursive: true })
  writeFileSync(path, [title, answers, reads].join('\n'))

  const session: Session = { state: 'working', since: 1, seenAt: 1, follows: [], folder: '/acme-api' }
  const node = toNode('one', session, await glimpseOf('one', folder), 1)
  expect([node.label, node.note]).toEqual(['Count the widgets', 'Read: widget.ts'])

  const idle = toNode('one', { ...session, state: 'idle' }, await glimpseOf('one', folder), 1)
  expect(idle.note).toBe('There are two.')
  expect(toNode('one', { ...session, title: 'Mine' }, { title: 'Theirs' }, 1).label).toBe('Mine')
})

test('a message a plugin sent shows without the words Claude Code puts around it', () => {
  const wrapped = 'The acme-api plugin sent a message:\nList the widgets\n\nThis is how Claude Code surfaces a prompt '
    + 'a plugin submits between turns. Address the message above.'
  const { messages } = conversationIn([said('user', wrapped)])

  expect(messages.map(({ text }) => text)).toEqual(['List the widgets'])
})

test('shows each tool call with what came back, in the order it happened', () => {
  const hunk = { oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['-one', '+two'] }
  const { items } = conversationIn([
    said('assistant', [{ type: 'tool_use', id: 'run', name: 'Bash', input: { command: 'ls widgets' } }]),
    said('assistant', [{ type: 'tool_use', id: 'edit', name: 'Edit', input: { file_path: '/acme-api/widget.ts' } }]),
    said('assistant', [{ type: 'tool_use', id: 'left', name: 'Read', input: {} }]),
    said('user', [{ type: 'tool_result', tool_use_id: 'run', content: 'No such folder', is_error: true }]),
    said('user', [{ type: 'tool_result', tool_use_id: 'edit', content: 'Done' }], {
      toolUseResult: { structuredPatch: [hunk] },
    }),
    said('user', [{ type: 'tool_result', tool_use_id: 'cut off before the tail', content: 'x' }]),
  ])

  expect(items.map(({ id, isDone, isError, output, patch }) => [id, isDone, isError, output, patch])).toEqual([
    ['run', true, true, '$ ls widgets\nNo such folder', undefined],
    ['edit', true, false, undefined, ['@@ -1,1 +1,1 @@', '-one', '+two']],
    ['left', undefined, undefined, undefined, undefined],
  ])
})

test('shows a slash command that was run and what it printed', () => {
  const entry = (content: string) => JSON.stringify({ type: 'system', subtype: 'local_command', content })
  const { items } = conversationIn([
    entry('<command-name>/context</command-name><command-args></command-args>'),
    entry('<local-command-stdout>\u001b[1mContext usage\u001b[22m</local-command-stdout>'),
  ])

  expect(items.map(({ kind, text }) => [kind, text])).toEqual([
    ['you', '/context'],
    ['agent', '```\nContext usage\n```'],
  ])
})
