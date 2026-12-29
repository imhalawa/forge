import { type Shell } from '@imhalawa/forge-web/ui'

import type { ReviewComment } from '../domain/review'

export const SPACES_HIDDEN = 'spaces-hidden'

export const useViewChoices = (shell: Shell, comments: ReviewComment[]) => {
  const [isResolvedHidden, setIsResolvedHidden] = shell.useKept('resolved-hidden', false)
  const [isSpaceHidden, setIsSpaceHidden] = shell.useKept(SPACES_HIDDEN, false)
  return {
    shown: isResolvedHidden ? comments.filter(comment => comment.state !== 'resolved') : comments,
    menu: {
      isResolvedHidden, onResolved: () => setIsResolvedHidden(!isResolvedHidden),
      isSpaceHidden, onSpaces: () => setIsSpaceHidden(!isSpaceHidden),
    },
  }
}
