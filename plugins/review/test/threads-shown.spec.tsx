import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { fileIconOf } from '../page/src/domain/file-kind'
import { movedTo, rewrittenTo, whereItWas } from '../page/src/domain/moved-line'
import { Comment } from '../page/src/organisms/diff-comments'

const file = 'one\ntwo\nthree\nfour\ntwo'

test('a comment follows its code, to the nearest place it is now', () => {
  expect(movedTo(file, { line: 9, code: 'three' })).toEqual({ line: 3, endLine: 3 })
  expect(movedTo(file, { line: 4, code: 'two' })).toEqual({ line: 5, endLine: 5 })
  expect(movedTo(file, { line: 8, endLine: 9, code: 'two\nthree' })).toEqual({ line: 2, endLine: 3 })
  expect(movedTo(file, { line: 2, code: 'gone' })).toBeUndefined()
})

const rewritten = [
  'using Acme;',
  'public async Task<Widget> GetWidget(int widgetId, bool withCap, CancellationToken token)',
  '{',
  'private async Task<WidgetDetails?> TryGetWidgetDetails(int widgetId, Shop shop, CancellationToken token)',
  '}',
].join('\n')

test('a comment on a line that was rewritten goes to the line that replaced it', () => {
  const code = 'private async Task<WidgetDetails?> ReadDetails(int widgetId, Shop shop, CancellationToken token)'

  expect(rewrittenTo(rewritten, { line: 44, code })).toEqual({ line: 4, endLine: 4 })
  expect(rewrittenTo(rewritten, { line: 2, code: 'var total = sum(prices, taxes, discounts);' })).toBeUndefined()
  expect(rewrittenTo(rewritten, { line: 2, code: '}' })).toBeUndefined()
})

test('a comment on removed code stays at its line, not above the file', () => {
  expect(whereItWas(rewritten, { line: 3 })).toEqual({ line: 3, endLine: 3 })
  expect(whereItWas(rewritten, { line: 40, endLine: 44 })).toEqual({ line: 5, endLine: 5 })
})

test('a file has the icon of its type', () => {
  const icons = ['a.cs', 'a.csproj', 'a.sln', 'a.ts', 'a.json', 'A.MD', 'a.yml'].map(fileIconOf)

  expect(icons.every(icon => icon.startsWith('<svg') && icon !== fileIconOf('a.unknown'))).toBe(true)
  expect(fileIconOf('src/Dockerfile')).not.toBe(fileIconOf('a.unknown'))
})

test('a resolved thread is one line until it is opened', () => {
  const comment = { id: '1', path: 'a.cs', line: 3, text: 'first line\nsecond line', state: 'resolved' as const }
  const nothing = () => {}
  const drawn = renderToStaticMarkup(
    <Comment comment={comment} onEdit={nothing} onDelete={nothing} onKeep={nothing}
      onReply={async () => true} onResolve={nothing} />,
  )

  expect(drawn).toContain('aria-expanded="false"')
  expect(drawn).toContain('first line')
  expect(drawn).not.toContain('second line')
})
