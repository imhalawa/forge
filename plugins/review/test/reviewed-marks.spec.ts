import { expect, test } from 'bun:test'

import { approve } from '../src/commands/approve-review'
import { markFile } from '../src/commands/mark-reviewed'
import { reviewOf } from '../src/queries/read-review'
import { madeUpReview } from './made-up-review'
import { widget } from './made-up-thread'

const isReviewed = async (reviewed: Parameters<typeof reviewOf>[0]) => (await reviewOf(reviewed)).files[0]!.isReviewed
const request = { path: widget.path, version: widget.version, isReviewed: true }

test('marking a file as reviewed does not stage it, and ends when the file changes or is unmarked', async () => {
  const files = [{ ...widget, isStaged: false }]
  const { reviewed, staged } = madeUpReview({ files })
  expect(await isReviewed(reviewed)).toBe(false)

  await markFile(reviewed, request)
  expect(await isReviewed(reviewed)).toBe(true)
  expect(staged).toEqual([])

  files[0] = { ...files[0]!, version: 'newer' }
  expect(await isReviewed(reviewed)).toBe(false)
  await expect(markFile(reviewed, request)).rejects.toThrow('changed after you opened it')

  files[0] = { ...files[0]!, version: widget.version }
  await markFile(reviewed, { ...request, isReviewed: false })
  expect(await isReviewed(reviewed)).toBe(false)
})

test('approving stages the approved files and marks them reviewed', async () => {
  const { reviewed, staged } = madeUpReview({ files: [{ ...widget, isStaged: false }] })

  await approve(reviewed, { [widget.path]: widget.version })

  expect(staged).toEqual([widget.path])
  expect(await isReviewed(reviewed)).toBe(true)
})
