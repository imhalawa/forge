import { type Shell } from '@imhalawa/forge-web/ui'

import { versionsOf } from '../domain/review-rules'
import type { ReviewFile } from '../domain/review'

type Change = (name: string, input: object) => Promise<boolean>

export const useApprove = (shell: Shell, change: Change) =>
  async (changed: ReviewFile[], reviewed: ReviewFile[], unchecked = 0) => {
    const isPart = reviewed.length > 0 && reviewed.length < changed.length
    const all = `Approve all ${changed.length} files`
    const left = unchecked === 1 ? '1 suggested comment is' : `${unchecked} suggested comments are`
    const answer = await shell.confirm({
      title: 'Approve this change',
      text: `The approved files are staged, as they are shown here.${unchecked ? ` ${left} not checked.` : ''}`,
      yes: isPart ? `Approve the ${reviewed.length} reviewed` : all,
      other: isPart ? all : undefined,
    })
    if (!answer) return
    await change('approve-review', { versions: versionsOf(answer === 'yes' && isPart ? reviewed : changed) })
  }
