import { expect, test } from 'bun:test'

import { hintOf, sortedByFolder, treeOf, type Tree } from '../page/src/domain/file-groups'

const shapeOf = ({ files, folders }: Tree<{ path: string }>): unknown[] => [
  ...files.map(file => file.path), ...folders.map(folder => [folder.name, shapeOf(folder)]),
]

test('files sit in a folder tree, and a chain of single folders takes one row', () => {
  const paths = ['src/b.ts', 'read.md', 'src/api/v1/z.ts', 'src/a.ts']
  const tree = treeOf(sortedByFolder(paths.map(path => ({ path }))))
  expect(shapeOf(tree)).toEqual(['read.md', ['src', ['src/a.ts', 'src/b.ts', ['api/v1', ['src/api/v1/z.ts']]]]])
})

test('a repeated name is told apart by the nearest folder that differs, in its short form', () => {
  const flirt = 'src/Acme.Adapter.Flirt/Infrastructure/Setup.cs'
  const stock = 'src/Acme.Adapter.Stock/Infrastructure/Setup.cs'
  const host = 'src/Host/Acme.Api/Extensions/Setup.cs'
  const paths = [flirt, stock, host, 'src/Alone.cs']

  expect(paths.map(path => hintOf(path, paths))).toEqual(['Flirt', 'Stock', 'Extensions', undefined])
})
