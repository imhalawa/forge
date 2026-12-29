import { expect, test } from 'bun:test'

import { createDrafts } from '../page/src/domain/kept-drafts'
import { createTexts } from '../page/src/domain/kept-texts'
import type { Writing } from '../page/src/domain/review'

const place: Writing = { path: 'src/widget.ts', side: 'new', line: 3, endLine: 3, text: '' }

test('a comment being written keeps its place and text per address while you are away', () => {
  const texts = createTexts()
  const drafts = createDrafts(texts)
  drafts.open('acme:one', place)
  texts.keep('acme:one', 'Rename this')
  drafts.leave('acme:one')

  expect(drafts.of('acme:one')).toEqual({ ...place, text: 'Rename this' })
  expect(drafts.of('acme:two')).toBeUndefined()
  expect(texts.hasAny()).toBe(true)

  drafts.close('acme:one')
  expect([drafts.of('acme:one'), texts.hasAny()]).toEqual([undefined, false])
})

test('an empty comment box is not brought back', () => {
  const drafts = createDrafts(createTexts())
  drafts.open('acme:one', place)
  drafts.leave('acme:one')

  expect(drafts.of('acme:one')).toBeUndefined()
})
