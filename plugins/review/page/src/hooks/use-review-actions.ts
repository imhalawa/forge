import type { Shell } from '@imhalawa/forge-web/ui'

import type { useDraft } from './use-draft'
import type { useReview } from './use-review'
import { revertWith } from './use-revert'
import type { FileActions, ReviewFile } from '../domain/review'

type Given = {
  shell: Shell
  review: ReturnType<typeof useReview>
  draft: ReturnType<typeof useDraft>
  onMarking: (file: ReviewFile, isReviewed: boolean) => void
  onSettled: (file: ReviewFile) => void
}

export const reviewActions = (given: Given): FileActions => {
  const { shell, review: { review, change }, draft, onMarking, onSettled } = given
  return {
    revert: revertWith(shell, change),
    write: draft.write,
    type: draft.type,
    open: file => void change('open-in-editor', { path: file.path }),
    mark: async file => {
      if (file.version === undefined) return
      const isReviewed = !file.isReviewed
      onMarking(file, isReviewed)
      await change('mark-reviewed', { path: file.path, version: file.version, isReviewed })
      onSettled(file)
    },
    remove: comment => void change('change-review-comment', { change: 'delete', id: comment.id }),
    keep: comment => void change('change-review-comment', { change: 'keep', id: comment.id, send: true }),
    reply: (comment, text) => change('change-review-comment', { change: 'reply', id: comment.id, text }),
    resolve: comment => void change('change-review-comment', { change: 'resolve', id: comment.id }),
    save: async (written, text) => {
      const version = review?.files.find(file => file.path === written.path)?.version
      const { id, path, line, endLine, code, side } = written
      const input = { change: id ? 'edit' : 'add', id, path, line, endLine, code, side, version, text, send: !id }
      if (await change('change-review-comment', input)) draft.close()
    },
  }
}
