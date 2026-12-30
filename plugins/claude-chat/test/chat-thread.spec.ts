import { expect, test } from 'bun:test'

import type { ChatItem } from '@imhalawa/forge-sdk/work/session-chat'
import { labelOf, stillWaiting, threadOf } from '../page/src/domain/chat-thread'

const SENT = Date.parse('2026-01-01T10:00:00Z')

const yours = (text: string, at: string): ChatItem => ({ id: at, kind: 'you', text, at })

const call = (id: string): ChatItem => ({ id, kind: 'tool', tool: 'Read', text: '' })

const stateIn = (part: unknown) => (part as { artifact: { state: string } }).artifact.state

test('one read message clears one waiting message, never an earlier one', () => {
  const waiting = [{ id: SENT, text: 'go on' }, { id: SENT + 1, text: 'go on' }]

  expect(stillWaiting([yours('go on', '2026-01-01T09:00:00Z')], waiting)).toHaveLength(2)
  expect(stillWaiting([yours('go on', '2026-01-01T10:00:01Z')], waiting)).toEqual([waiting[1]!])
})

test('only an unfinished call of the last turn counts as running', () => {
  const thread = threadOf([call('old'), yours('next', '2026-01-01T10:00:00Z'), call('new')], [], true)

  expect(thread.map(({ role }) => role)).toEqual(['assistant', 'user', 'assistant'])
  expect([0, 2].map(turn => stateIn(thread[turn]!.content[0]))).toEqual(['left', 'running'])
})

test('a path is shown by its last two parts, a command as it is', () => {
  expect(labelOf('/home/sam/acme-api/src/widget.ts')).toBe('src/widget.ts')
  expect(labelOf('List the widgets')).toBe('List the widgets')
})
