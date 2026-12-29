import type { useDraft } from './use-draft'
import type { useReview } from './use-review'
import type { FileActions, ReviewFile } from '../domain/review'

type Given = {
  review: ReturnType<typeof useReview>
  draft: ReturnType<typeof useDraft>
  onStaged: (file: ReviewFile) => void
}

export const reviewActions = ({ review: { review, change }, draft, onStaged }: Given): FileActions => ({
  write: draft.write,
  type: draft.type,
  open: file => void change('open-in-editor', { path: file.path }),
  stage: async file => {
    if (file.version === undefined) return
    const input = { path: file.path, version: file.version ?? '', isStaged: !file.isReviewed }
    const isDone = await change('stage-file', input)
    if (isDone && !file.isReviewed) onStaged(file)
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
})
