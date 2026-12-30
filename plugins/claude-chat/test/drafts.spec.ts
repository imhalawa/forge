import { expect, test } from 'bun:test'

import { createDrafts } from '../page/src/domain/drafts'

test('a change that comes late works on what is written by then', () => {
  const drafts = createDrafts()
  const sent = 'go on'
  drafts.change('claude:one', () => sent)
  drafts.change('claude:one', () => 'go on, please')
  drafts.change('claude:one', before => (before === sent ? '' : before))

  expect(drafts.of('claude:one')).toBe('go on, please')
  expect(drafts.of('claude:two')).toBe('')
})

test('tells whether any agent has unsent words, and each change', () => {
  const drafts = createDrafts()
  let told = 0
  drafts.subscribe(() => told++)

  expect(drafts.hasUnsent()).toBe(false)
  drafts.change('claude:one', () => '  ')
  expect(drafts.hasUnsent()).toBe(false)
  drafts.change('claude:one', () => 'go')
  expect(drafts.hasUnsent()).toBe(true)
  expect(told).toBe(2)
})
