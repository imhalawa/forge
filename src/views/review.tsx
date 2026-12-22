import type { RenderElement } from 'claude-code'

import type { Review } from '../../types'
import { commentsOf } from '../state/review'
import type { Ui } from './band'
import { kitOf } from './roles'
import { plural } from './text'

export const REVIEW_PANE = 'forge-review'

export const reviewPane = (review: Review | null, ui: Ui, rows: number, wheel: number): RenderElement => {
  const { Text } = ui.t
  if (!review) return <Text dimColor>No change is open for review</Text>
  if (review.files.length === 0) return <Text dimColor>{`No changes to review in ${review.name}`}</Text>
  const { path, files, diff, note, drafts } = review
  return kitOf(ui).Diff({
    id: 'review', path, files, diff, ...(note ? { note } : {}), comments: commentsOf(review), rows, wheel,
    sendQuestion: `Send ${plural(drafts.length, 'comment')} to the session that built this?`,
  })
}
