import type { ReviewComment } from '../domain/review'
import type { Shell } from '../domain/shell'

export const useResolved = (shell: Shell, comments: ReviewComment[]) => {
  const [isHidden, setIsHidden] = shell.useKept('resolved-hidden', false)
  return {
    shown: isHidden ? comments.filter(comment => comment.state !== 'resolved') : comments,
    menu: { isResolvedHidden: isHidden, onResolved: () => setIsHidden(!isHidden) },
  }
}
