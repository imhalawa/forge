import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { fileIconOf } from '../page/src/domain/file-kind'
import { movedTo } from '../page/src/domain/moved-line'
import { Comment } from '../page/src/organisms/diff-comments'

const file = 'one\ntwo\nthree\nfour\ntwo'

test('a comment follows its code, to the nearest place it is now', () => {
  expect(movedTo(file, { line: 9, code: 'three' })).toEqual({ line: 3, endLine: 3 })
  expect(movedTo(file, { line: 4, code: 'two' })).toEqual({ line: 5, endLine: 5 })
  expect(movedTo(file, { line: 8, endLine: 9, code: 'two\nthree' })).toEqual({ line: 2, endLine: 3 })
  expect(movedTo(file, { line: 2, code: 'gone' })).toBeUndefined()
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
