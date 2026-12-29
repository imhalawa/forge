import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { FileList } from '../page/src/organisms/file-list'

const file = (path: string, isReviewed: boolean) =>
  ({ path, state: 'modified', version: '1', isReviewed, additions: 1, deletions: 0 })

const nothing = () => undefined

const listOf = (files: ReturnType<typeof file>[], isFlat = false) => renderToStaticMarkup(
  <FileList files={files} comments={[]} onPick={nothing} onFoldAll={nothing} isFlat={isFlat} onFlat={nothing} />,
)

test('reviewed files sit in their own section under the files left to review', () => {
  const page = listOf([file('done.ts', true), file('left.ts', false)])
  const [left, reviewed] = page.split('reviewed-files')

  expect(left).toContain('left.ts')
  expect(left).not.toContain('done.ts')
  expect(reviewed).toContain('Reviewed (1)')
  expect(reviewed).toContain('done.ts')
})

test('there is no reviewed section before any file is reviewed', () => {
  expect(listOf([file('left.ts', false)])).not.toContain('reviewed-files')
})

test('the flat view lists file names without folders, sorted by name', () => {
  const page = listOf([file('src/zed.ts', false), file('lib/deep/alpha.ts', false)], true)

  expect(page).not.toContain('folder-row')
  expect(page).not.toContain('class="file-folder"')
  expect(page.indexOf('>alpha.ts<')).toBeLessThan(page.indexOf('>zed.ts<'))
})

test('the flat view tells repeated names apart by their folder', () => {
  const page = listOf([file('src/core/index.ts', false), file('src/host/index.ts', true)], true)

  expect(page).toContain('class="file-folder">core<')
  expect(page).toContain('class="file-folder">host<')
})
