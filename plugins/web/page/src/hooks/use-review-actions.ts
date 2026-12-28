import type { useDraft } from './use-draft'
import type { useReview } from './use-review'
import type { FileActions, ReviewFile } from '../domain/review'

type Given = {
  review: ReturnType<typeof useReview>
  draft: ReturnType<typeof useDraft>
  pick: FileActions['pick']
  onStaged: (file: ReviewFile) => void
}

export const reviewActions = ({ review: { review, change }, draft, pick, onStaged }: Given): FileActions => ({
  write: draft.write,
  type: draft.type,
  pick,
  open: file => void change('open-in-editor', { path: file.path }),
  stage: async file => {
    const input = { path: file.path, version: file.version ?? '', isStaged: !file.isStaged }
    const isDone = await change('stage-file', input)
    if (isDone && !file.isStaged) onStaged(file)
  },
  remove: comment => void change('change-review-comment', { change: 'delete', id: comment.id }),
  keep: comment => void change('change-review-comment', { change: 'keep', id: comment.id }),
  save: async (written, text) => {
    const version = review?.files.find(file => file.path === written.path)?.version
    const { id, path, line, endLine, code, side } = written
    const input = { change: id ? 'edit' : 'add', id, path, line, endLine, code, side, version, text }
    if (await change('change-review-comment', input)) draft.close()
  },
})
