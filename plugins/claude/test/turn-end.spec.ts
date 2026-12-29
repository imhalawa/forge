import { expect, test } from 'bun:test'

import { type TurnEnd, turnEnd } from '../session/src/domain/turn-end'

const asks = (note: string): TurnEnd => ({ state: 'waiting', note })
const done = (note?: string): TurnEnd => ({ state: 'idle', note })

test.each([
  ['Two files changed. Shall I push?', asks('Shall I push?')],
  ['All good.\n\n**Shall I push `main`?**', asks('Shall I push main?')],
  ['Which one do you want?\n\n- Widget\n2. Gadget', asks('Which one do you want?')],
  ['I looked.\n\n- Should the [docs](http://a.test/x?a=b) move too?', asks('Should the docs move too?')],
  ['Is it done (all of it?)', asks('Is it done (all of it?)')],
  ['Why did it fail? The cache was stale.', done('Why did it fail? The cache was stale.')],
  ['Done.\n\nSee http://a.test/x?a=b', done('See http://a.test/x?a=b')],
  ['Ran the tests.\n\n## All 4 pass.', done('All 4 pass.')],
  ['Changed:\n- `widget.ts`', done('widget.ts')],
  ['Run this:\n\n```sh\nls ?\n```', done('Run this:')],
  ['## What changed?\n- Widget', done('Widget')],
  ['', done()],
])('an answer %j', (answer, expected) => {
  expect(turnEnd('answer', answer)).toEqual(expected)
})

test('a long last line is cut', () => {
  expect(turnEnd('answer', 'a'.repeat(300)).note).toHaveLength(200)
})

test('a stopped turn says nothing, and a failed one says so', () => {
  expect(turnEnd('aborted', 'Shall I')).toEqual(done())
  expect(turnEnd('error', 'Shall I?')).toEqual(done('Claude stopped without an answer.'))
  expect(turnEnd('refusal', '')).toEqual(done('Claude stopped without an answer.'))
})
