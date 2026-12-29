import { type Shell } from '@imhalawa/forge-web/ui'

import type { ReviewComment } from '../domain/review'

export const useResolved = (shell: Shell, comments: ReviewComment[]) => {
  const [isHidden, setIsHidden] = shell.useKept('resolved-hidden', false)
  return {
    shown: isHidden ? comments.filter(comment => comment.state !== 'resolved') : comments,
    menu: { isResolvedHidden: isHidden, onResolved: () => setIsHidden(!isHidden) },
  }
}
