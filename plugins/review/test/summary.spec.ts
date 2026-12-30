import { expect, test } from 'bun:test'

import { summarize } from '../src/commands/summarize-review'
import { followUpRequest, reviewRequest } from '../src/domain/review-request'
import type { ChangedFile } from '../src/domain/changed-file'
import { reviewOf } from '../src/queries/read-review'
import { madeUpReview } from './made-up-review'
import { inReadingOrder } from '../page/src/domain/reading-order'

const fileAt = (path: string, version = 'v1'): ChangedFile =>
  ({ path, state: 'changed', isStaged: false, version, additions: 1, deletions: 0, isBinary: false, patch: '' })

const written = {
  flow: 'flowchart TD\n  Order --> Widget',
  what: 'Widgets can be renamed.',
  why: 'Names were fixed at creation.',
  groups: [{ name: 'Rename', files: [{ path: 'src/widget.ts', line: 'Adds rename' }] }],
}

test('an agent writes the summary of a change, and the review says when it is older than the files', async () => {
  const files = [fileAt('src/widget.ts'), fileAt('src/other.ts')]
  const { reviewed, events } = madeUpReview({ files })
  expect((await reviewOf(reviewed)).summary).toBeUndefined()

  await summarize(reviewed, written)
  expect((await reviewOf(reviewed)).summary).toEqual({ ...written, isOutdated: false })
  expect(events).toEqual([])

  files[1] = fileAt('src/other.ts', 'v2')
  expect((await reviewOf(reviewed)).summary?.isOutdated).toBe(true)
  files.pop()
  expect((await reviewOf(reviewed)).summary?.isOutdated).toBe(true)
})

test('a summary of a file that is not in the change is refused', async () => {
  const { reviewed } = madeUpReview({ files: [fileAt('src/widget.ts')] })
  const groups = [{ name: 'Rename', files: [{ path: 'src/gone.ts', line: 'x' }] }]

  await expect(summarize(reviewed, { ...written, groups })).rejects.toThrow('src/gone.ts')
})

test('files are read in the order of the groups, with the undescribed and the tests after them', () => {
  const paths = ['a.ts', 'test/b.spec.ts', 'c.ts', 'src/WidgetTests.cs', 'd.ts']
  const files = paths.map(path => ({ path, state: 'changed' }))
  const groups = [
    { name: 'First', files: [{ path: 'd.ts', line: 'D' }, { path: 'test/b.spec.ts', line: 'B' }] },
    { name: 'Second', files: [{ path: 'a.ts', line: 'A' }, { path: 'gone.ts', line: 'G' }] },
  ]
  const order = inReadingOrder(files, { what: '', why: '', groups })

  expect(order.groups.map(({ name, rows }) => [name, rows.map(row => row.path)])).toEqual([
    ['First', ['d.ts']],
    ['Second', ['a.ts']],
    ['Not described', ['c.ts']],
    ['Tests', ['test/b.spec.ts', 'src/WidgetTests.cs']],
  ])
  expect(order.groups.at(-1)!.rows[0]!.line).toBe('B')
  expect(order.files.map(file => file.path)).toEqual(['d.ts', 'a.ts', 'c.ts', 'test/b.spec.ts', 'src/WidgetTests.cs'])
  expect(inReadingOrder(files).files.map(file => file.path)[0]).toBe('a.ts')
})

test('the review agent is asked for the summary, the first time and again', () => {
  expect(reviewRequest('git:/acme', 'main')).toContain('summarize-review')
  expect(followUpRequest('git:/acme', [])).toContain('summarize-review')
})
