import { expect, test } from 'bun:test'

import { approvable, noteOf, placeAbove } from '../page/src/domain/review-rules'
import { createTexts } from '../page/src/domain/kept-texts'

test('a comment with no line to sit on goes above the code', () => {
  const lines = { old: 3, new: 3 }

  expect(placeAbove(undefined, 'new', 2)).toBe(true)
  expect(placeAbove(lines, 'new', undefined)).toBe(true)
  expect(placeAbove(lines, 'new', 4)).toBe(true)
  expect(placeAbove(lines, 'old', 2)).toBe(false)
})

test('a file with no patch says why', () => {
  expect(noteOf({ isBinary: true })).toBe('A binary file has no lines to show.')
  expect(noteOf({ files: [] })).toBe('This file has no change any more.')
  expect(noteOf({ files: [{}] })).toBe('This file is too large to show.')
  expect(noteOf({ files: [{ patch: '' }] })).toBe('There are no changed lines to show.')
  expect(noteOf({ files: [{ patch: '@@' }] })).toBeUndefined()
  expect(noteOf({})).toBeUndefined()
})

test('a file that left the change is not approved', () => {
  const changed = { path: 'widget.txt', state: 'changed', version: 'v1' }

  expect(approvable([changed, { path: 'gone.txt', state: 'changed' }])).toEqual([changed])
})

test('a second send is ignored while the first one runs', async () => {
  const sent: string[] = []
  const gate = Promise.withResolvers<void>()
  const texts = createTexts()
  const send = (text: string) => texts.once('a', async () => {
    sent.push(text)
    await gate.promise
  })
  const first = send('one')
  void send('one')
  gate.resolve()
  await first
  await send('two')

  expect(sent).toEqual(['one', 'two'])
})

test('an unsent reply is kept, and cleared only by what was sent', () => {
  const texts = createTexts()
  texts.keep('a', 'first ')
  expect(texts.of('a')).toBe('first ')
  texts.sent('a', 'first')
  expect(texts.hasAny()).toBe(false)

  texts.keep('a', 'first and more')
  texts.sent('a', 'first')
  expect(texts.of('a')).toBe('first and more')
})
