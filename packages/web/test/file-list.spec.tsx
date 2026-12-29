import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { FileList } from '../page/src/organisms/file-list'

const file = (path: string, isReviewed: boolean) =>
  ({ path, state: 'modified', version: '1', isReviewed, additions: 1, deletions: 0 })

const listOf = (files: ReturnType<typeof file>[]) => renderToStaticMarkup(
  <FileList files={files} comments={[]} onPick={() => undefined} onFoldAll={() => undefined} />,
)

test('reviewed files sit in their own section under the files left to review', () => {
  const page = listOf([file('done.ts', true), file('left.ts', false)])
  const [left, reviewed] = page.split('<details')

  expect(left).toContain('left.ts')
  expect(left).not.toContain('done.ts')
  expect(reviewed).toContain('Reviewed (1)')
  expect(reviewed).toContain('done.ts')
})

test('there is no reviewed section before any file is reviewed', () => {
  expect(listOf([file('left.ts', false)])).not.toContain('<details')
})
