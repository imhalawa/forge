import { expect, test } from 'bun:test'

import { filesFor, mentionIn, withMention } from '../page/src/domain/mention'

test('a file is offered while an at-sign word is being typed, and put in its place', () => {
  expect(mentionIn('look at @wid')).toBe('wid')
  expect(mentionIn('mail sam@acme')).toBeUndefined()
  expect(filesFor(['src/widget.ts', 'README.md', 'test/widget.spec.ts'], 'Widget')).toEqual([
    'src/widget.ts', 'test/widget.spec.ts',
  ])
  expect(withMention('look at @wid', 'src/widget.ts')).toBe('look at @src/widget.ts ')
})
