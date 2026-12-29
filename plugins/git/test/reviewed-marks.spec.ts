import { expect, test } from 'bun:test'

import { reviewOf } from '../src/queries/read-review'
import { markReviewed } from '../src/store/reviewed-marks'
import { FOLDER, madeUpReview } from './made-up-review'
import { widget } from './made-up-thread'

const isReviewed = async (reviewed: Parameters<typeof reviewOf>[0]) => (await reviewOf(reviewed)).files[0]!.isReviewed

test('a reviewed mark survives an unstaged file, and ends when the file changes or is unmarked', async () => {
  const files = [{ ...widget, isStaged: false }]
  const { reviewed } = madeUpReview({ files })
  expect(await isReviewed(reviewed)).toBe(false)

  await markReviewed(reviewed.core, FOLDER, widget.path, widget.version, true)
  expect(await isReviewed(reviewed)).toBe(true)

  files[0] = { ...files[0]!, version: 'newer' }
  expect(await isReviewed(reviewed)).toBe(false)

  files[0] = { ...files[0]!, version: widget.version }
  await markReviewed(reviewed.core, FOLDER, widget.path, widget.version, false)
  expect(await isReviewed(reviewed)).toBe(false)
})

test('a file staged outside the page counts as reviewed', async () => {
  const { reviewed } = madeUpReview({ files: [{ ...widget, isStaged: true }] })

  expect(await isReviewed(reviewed)).toBe(true)
})
