import { expect, test } from 'bun:test'

import { sortedByFolder, treeOf, type Tree } from '../page/src/domain/file-groups'

const shapeOf = ({ files, folders }: Tree<{ path: string }>): unknown[] => [
  ...files.map(file => file.path), ...folders.map(folder => [folder.name, shapeOf(folder)]),
]

test('files sit in a folder tree, and a chain of single folders takes one row', () => {
  const paths = ['src/b.ts', 'read.md', 'src/api/v1/z.ts', 'src/a.ts']
  const tree = treeOf(sortedByFolder(paths.map(path => ({ path }))))
  expect(shapeOf(tree)).toEqual(['read.md', ['src', ['src/a.ts', 'src/b.ts', ['api/v1', ['src/api/v1/z.ts']]]]])
})
