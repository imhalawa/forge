import { expect, test } from 'bun:test'

import { groupsOf, sortedByFolder } from '../page/src/domain/file-groups'

test('files are listed under one heading per folder, root files first', () => {
  const paths = ['src/b.ts', 'read.md', 'src/api/z.ts', 'src/a.ts']
  const groups = groupsOf(sortedByFolder(paths.map(path => ({ path }))))
  expect(groups.map(group => [group.folder, group.files.map(file => file.path)])).toEqual([
    ['', ['read.md']], ['src', ['src/a.ts', 'src/b.ts']], ['src/api', ['src/api/z.ts']],
  ])
})
