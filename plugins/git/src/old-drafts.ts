import { logProblem, readOldStore } from '@imhalawa/forge-sdk'
import type { KeptComment, Side } from './review-types'

const SELECT_DRAFTS = 'select draft from review_drafts where worktree=? order by at, rowid'

type OldDraft = {
  id: string
  path: string
  text: string
  side: Side
  start: number
  end: number
  code: string
  selected?: string
}

export const toComment = ({ id, path, text, side, start, end, code, selected }: OldDraft): KeptComment => ({
  id,
  path,
  text,
  side,
  line: start,
  endLine: end,
  code,
  selected,
})

export const oldDrafts = (folder: string): KeptComment[] => {
  try {
    const rows = readOldStore<{ draft: string }>(SELECT_DRAFTS, folder)
    const drafts = rows.map(row => JSON.parse(row.draft) as OldDraft)
    return drafts.filter(draft => draft.id && draft.path && draft.text).map(toComment)
  } catch (error) {
    logProblem(error)
    return []
  }
}
