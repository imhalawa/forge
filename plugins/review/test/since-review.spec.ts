import { expect, test } from 'bun:test'

import { approve } from '../src/commands/approve-review'
import { markFile } from '../src/commands/mark-reviewed'
import { newSideOf } from '../src/domain/marked-text'
import { reviewOf } from '../src/queries/read-review'
import { readMarkedText } from '../src/store/reviewed-marks'
import { FOLDER, madeUpReview } from './made-up-review'
import { widget } from './made-up-thread'

const patch = '--- a/widget.ts\n+++ b/widget.ts\n@@ -1,2 +1,2 @@\n one\n-two\n+three\n'
const marked = { ...widget, patch }
const request = { path: widget.path, version: widget.version, isReviewed: true }
const fileOf = async (reviewed: Parameters<typeof reviewOf>[0]) => (await reviewOf(reviewed)).files[0]!
const textOf = ({ reviewed }: ReturnType<typeof madeUpReview>) => readMarkedText(reviewed.core, FOLDER, widget.path)

test('keeps the new side of the file you marked', () => {
  expect(newSideOf(patch)).toBe('one\nthree')
})

test('a file changed after you marked it offers what changed since', async () => {
  const files = [marked]
  const made = madeUpReview({ files })
  await markFile(made.reviewed, request)
  expect((await fileOf(made.reviewed)).hasSince).toBeUndefined()

  files[0] = { ...marked, version: 'newer' }

  expect(await fileOf(made.reviewed)).toMatchObject({ isReviewed: false, hasSince: true })
  expect(await textOf(made)).toBe('one\nthree')
})

test('approving keeps the text too', async () => {
  const made = madeUpReview({ files: [marked] })

  await approve(made.reviewed, { [widget.path]: widget.version })

  expect(await textOf(made)).toBe('one\nthree')
})

test('a mark kept without text still counts and offers nothing', async () => {
  const files = [marked]
  const { reviewed } = madeUpReview({ files })
  await reviewed.core.put('reviewed', `${FOLDER}\n${widget.path}`, { path: widget.path, version: widget.version })
  expect(await fileOf(reviewed)).toMatchObject({ isReviewed: true })

  files[0] = { ...marked, version: 'newer' }

  expect((await fileOf(reviewed)).hasSince).toBeUndefined()
})
