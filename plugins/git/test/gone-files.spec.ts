import { expect, test } from 'bun:test'

import { changeComment } from '../src/commands/change-review-comment'
import { reviewOf } from '../src/queries/read-review'
import { saveComment } from '../src/store/comments'
import { FOLDER, madeUpReview } from './made-up-review'
import { widget } from './made-up-thread'

const paths = async (reviewed: Parameters<typeof reviewOf>[0]) => {
  const { files, comments } = await reviewOf(reviewed)
  return { files: files.map(file => file.path), comments: comments.map(comment => comment.id) }
}

test('a file that left the change stays only while a comment of yours is open', async () => {
  const { reviewed } = madeUpReview({ files: [widget] })
  const keep = (id: string, rest: object) =>
    saveComment(reviewed.core, FOLDER, { id, path: 'src/old.ts', text: id, ...rest })
  await keep('mine', { isSent: true, state: 'answered' })
  await keep('tip', { isSuggested: true })

  expect(await paths(reviewed)).toEqual({ files: [widget.path, 'src/old.ts'], comments: ['mine', 'tip'] })

  await changeComment(reviewed, { change: 'resolve', id: 'mine' })

  expect(await paths(reviewed)).toEqual({ files: [widget.path], comments: [] })
})

test('suggestions and resolved threads stay on a file that is still in the change', async () => {
  const { reviewed } = madeUpReview({ files: [widget] })
  await saveComment(reviewed.core, FOLDER, { id: 'tip', path: widget.path, text: 'tip', isSuggested: true })
  await saveComment(reviewed.core, FOLDER, { id: 'done', path: widget.path, text: 'done', state: 'resolved' })

  expect((await paths(reviewed)).comments).toEqual(['tip', 'done'])
})
