import { expect, test } from 'bun:test'

import { midTurnText } from '../session/src/domain/mid-turn'
import { conversationIn } from '../src/domain/conversation'

test('waiting messages are framed without claiming who sent them', () => {
  expect(midTurnText([])).toBeUndefined()
  expect(midTurnText([{ id: 1, text: 'Why new?' }, { id: 2, text: 'And this?' }])).toBe(
    'This message was sent to you while you were working. Answer it now, then continue your task:\n\nWhy '
      + 'new?\n\nAnd this?',
  )
})

test('a message handed over mid-turn stays in the chat', () => {
  const entry = (content: string, isSidechain = false) => JSON.stringify({
    isSidechain,
    attachment: { type: 'hook_additional_context', content: [content, 'A coding rule.'] },
    type: 'attachment',
    timestamp: '2026-01-01T10:00:00Z',
  })
  const handed = midTurnText([{ id: 1, text: 'Why new?' }])!

  expect(conversationIn([entry(handed), entry(handed, true)]).messages)
    .toEqual([{ from: 'you', text: 'Why new?', at: '2026-01-01T10:00:00Z' }])
})
