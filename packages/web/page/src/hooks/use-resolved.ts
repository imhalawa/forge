import type { ReviewComment } from '../domain/review'
import { useKept } from './use-kept'

export const useResolved = (comments: ReviewComment[]) => {
  const [isHidden, setIsHidden] = useKept('resolved-hidden', false)
  return {
    shown: isHidden ? comments.filter(comment => comment.state !== 'resolved') : comments,
    menu: { isResolvedHidden: isHidden, onResolved: () => setIsHidden(!isHidden) },
  }
}
