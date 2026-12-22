import { expect, test } from 'bun:test'

import type { WebFile } from '../../types'
import { inOrder, tellingFolder, treeOf } from '../../web/src/library/file-order'

const files = ['src/cart/total.ts', 'src/orders/api/index.ts', 'src/cart/index.ts', 'README.md', 'docs/a/b/guide.md'].map(path => ({ path }) as WebFile)

test('the list is ordered by file name, the tree by folder', () => {
  expect(inOrder(files, 'list').map(file => file.path)).toEqual(['docs/a/b/guide.md', 'src/cart/index.ts', 'src/orders/api/index.ts', 'README.md', 'src/cart/total.ts'])
  expect(inOrder(files, 'tree').map(file => file.path)).toEqual(['docs/a/b/guide.md', 'src/cart/index.ts', 'src/cart/total.ts', 'src/orders/api/index.ts', 'README.md'])
})

test('folders that hold one folder share a row', () => {
  const tree = treeOf(files)
  expect(tree.folders.map(folder => folder.name)).toEqual(['docs/a/b', 'src'])
  expect(tree.folders[1]!.folders.map(folder => [folder.name, folder.path])).toEqual([['cart', 'src/cart/'], ['orders/api', 'src/orders/api/']])
})

test('only files that share a name show their folder', () => {
  expect(files.map(file => tellingFolder(file, files))).toEqual(['', 'api', 'cart', '', ''])
})
