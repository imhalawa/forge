import { expect, test } from 'bun:test'

import { midTurnText } from '../session/src/domain/mid-turn'

test('waiting messages are framed as the user speaking', () => {
  expect(midTurnText([])).toBeUndefined()
  expect(midTurnText([{ id: 1, text: 'Why new?' }, { id: 2, text: 'And this?' }])).toBe(
    'The user wrote this while you were working. Answer it now, then go on:\n\nWhy new?\n\nAnd this?',
  )
})
